// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/**
 * @title ScholarChain Attendance
 * @dev Smart contract for blockchain-based student attendance with token management
 * @notice Phase 2: Token minting, attendance verification, and event logging
 */
contract Attendance {
    // ============ Structs ============
    
    struct AttendanceRecord {
        string sessionId;
        string studentId;
        uint256 timestamp;
        bool isPresent;
        bool isValid;
        string tokenId;  // Anonymous token ID for privacy
    }

    struct StudentToken {
        uint256 balance;
        uint256 totalEarned;
        uint256 totalSpent;
        bool isRegistered;
    }

    // ============ State Variables ============
    
    address public owner;
    
    // Mapping from record hash to attendance record
    mapping(bytes32 => AttendanceRecord) public records;
    
    // Array to store all record hashes
    bytes32[] public recordHashes;
    
    // Mapping from student ID hash to their token info
    mapping(bytes32 => StudentToken) public studentTokens;
    
    // Mapping to track attendance per session per student (prevent duplicates)
    mapping(bytes32 => bool) public attendanceMarked;
    
    // Mapping from session ID to active status
    mapping(bytes32 => bool) public activeSessions;
    
    // Initial token amount when student enrolls
    uint256 public constant INITIAL_TOKEN_AMOUNT = 100;
    
    // Token reward for attendance
    uint256 public constant ATTENDANCE_REWARD = 1;
    
    // Token penalty for missed session
    uint256 public constant ABSENCE_PENALTY = 2;

    // ============ Events ============
    
    event TokenMinted(
        bytes32 indexed studentHash,
        string studentId,
        uint256 amount,
        uint256 newBalance,
        uint256 timestamp
    );
    
    event AttendanceClaimed(
        bytes32 indexed recordHash,
        bytes32 indexed studentHash,
        string sessionId,
        string tokenId,
        bool isValid,
        uint256 timestamp
    );
    
    event TokenDecremented(
        bytes32 indexed studentHash,
        string studentId,
        uint256 amount,
        uint256 newBalance,
        string reason,
        uint256 timestamp
    );
    
    event SessionCreated(
        bytes32 indexed sessionHash,
        string sessionId,
        uint256 timestamp
    );
    
    event SessionEnded(
        bytes32 indexed sessionHash,
        string sessionId,
        uint256 timestamp
    );
    
    event InvalidAttendanceAttempt(
        bytes32 indexed studentHash,
        string sessionId,
        string reason,
        uint256 timestamp
    );

    // ============ Modifiers ============
    
    modifier onlyOwner() {
        require(msg.sender == owner, "Only owner can call this function");
        _;
    }
    
    modifier studentRegistered(string memory studentId) {
        bytes32 studentHash = keccak256(abi.encodePacked(studentId));
        require(studentTokens[studentHash].isRegistered, "Student not registered");
        _;
    }

    // ============ Constructor ============
    
    constructor() {
        owner = msg.sender;
    }

    // ============ Token Management Functions ============
    
    /**
     * @dev Mint attendance tokens for a student upon enrollment
     * @param studentId The unique ID of the student
     * @param amount Amount of tokens to mint (use 0 for default INITIAL_TOKEN_AMOUNT)
     * @return success Whether minting was successful
     */
    function mintAttendanceToken(
        string memory studentId,
        uint256 amount
    ) public onlyOwner returns (bool success) {
        bytes32 studentHash = keccak256(abi.encodePacked(studentId));
        
        uint256 mintAmount = amount > 0 ? amount : INITIAL_TOKEN_AMOUNT;
        
        if (!studentTokens[studentHash].isRegistered) {
            studentTokens[studentHash] = StudentToken({
                balance: mintAmount,
                totalEarned: mintAmount,
                totalSpent: 0,
                isRegistered: true
            });
        } else {
            studentTokens[studentHash].balance += mintAmount;
            studentTokens[studentHash].totalEarned += mintAmount;
        }
        
        emit TokenMinted(
            studentHash,
            studentId,
            mintAmount,
            studentTokens[studentHash].balance,
            block.timestamp
        );
        
        return true;
    }
    
    /**
     * @dev Get student token balance
     * @param studentId The unique ID of the student
     * @return balance Current token balance
     */
    function getStudentBalance(string memory studentId) public view returns (uint256 balance) {
        bytes32 studentHash = keccak256(abi.encodePacked(studentId));
        return studentTokens[studentHash].balance;
    }
    
    /**
     * @dev Check if student is registered
     * @param studentId The unique ID of the student
     * @return registered Whether student is registered
     */
    function isStudentRegistered(string memory studentId) public view returns (bool registered) {
        bytes32 studentHash = keccak256(abi.encodePacked(studentId));
        return studentTokens[studentHash].isRegistered;
    }

    // ============ Session Management Functions ============
    
    /**
     * @dev Create/activate an attendance session
     * @param sessionId The unique ID of the session
     */
    function createSession(string memory sessionId) public onlyOwner {
        bytes32 sessionHash = keccak256(abi.encodePacked(sessionId));
        require(!activeSessions[sessionHash], "Session already exists");
        
        activeSessions[sessionHash] = true;
        
        emit SessionCreated(sessionHash, sessionId, block.timestamp);
    }
    
    /**
     * @dev End an attendance session
     * @param sessionId The unique ID of the session
     */
    function endSession(string memory sessionId) public onlyOwner {
        bytes32 sessionHash = keccak256(abi.encodePacked(sessionId));
        require(activeSessions[sessionHash], "Session not active");
        
        activeSessions[sessionHash] = false;
        
        emit SessionEnded(sessionHash, sessionId, block.timestamp);
    }
    
    /**
     * @dev Check if session is active
     * @param sessionId The unique ID of the session
     * @return active Whether session is active
     */
    function isSessionActive(string memory sessionId) public view returns (bool active) {
        bytes32 sessionHash = keccak256(abi.encodePacked(sessionId));
        return activeSessions[sessionHash];
    }

    // ============ Attendance Functions ============
    
    /**
     * @dev Claim attendance for a session (called by backend after validation)
     * @param sessionId The ID of the attendance session
     * @param studentId The ID of the student
     * @param tokenId Anonymous token ID for privacy
     * @param isValid Whether the attendance is valid (passed liveness check)
     * @return recordHash The hash of the recorded attendance
     */
    function claimAttendance(
        string memory sessionId,
        string memory studentId,
        string memory tokenId,
        bool isValid
    ) public onlyOwner studentRegistered(studentId) returns (bytes32) {
        bytes32 studentHash = keccak256(abi.encodePacked(studentId));
        bytes32 sessionHash = keccak256(abi.encodePacked(sessionId));
        bytes32 attendanceKey = keccak256(abi.encodePacked(sessionId, studentId));
        
        // Check for duplicate attendance
        require(!attendanceMarked[attendanceKey], "Attendance already marked for this session");
        
        // Mark attendance as recorded
        attendanceMarked[attendanceKey] = true;
        
        // Create record hash
        bytes32 recordHash = keccak256(
            abi.encodePacked(sessionId, studentId, tokenId, block.timestamp)
        );
        
        // Store the attendance record
        records[recordHash] = AttendanceRecord({
            sessionId: sessionId,
            studentId: studentId,
            timestamp: block.timestamp,
            isPresent: true,
            isValid: isValid,
            tokenId: tokenId
        });
        
        recordHashes.push(recordHash);
        
        // Update token balance if valid attendance
        if (isValid) {
            studentTokens[studentHash].balance += ATTENDANCE_REWARD;
            studentTokens[studentHash].totalEarned += ATTENDANCE_REWARD;
        } else {
            // Log invalid attempt
            emit InvalidAttendanceAttempt(
                studentHash,
                sessionId,
                "Liveness check failed",
                block.timestamp
            );
        }
        
        emit AttendanceClaimed(
            recordHash,
            studentHash,
            sessionId,
            tokenId,
            isValid,
            block.timestamp
        );
        
        return recordHash;
    }
    
    /**
     * @dev Record absence and decrement tokens
     * @param sessionId The ID of the session
     * @param studentId The ID of the student
     * @param reason Reason for absence
     */
    function recordAbsence(
        string memory sessionId,
        string memory studentId,
        string memory reason
    ) public onlyOwner studentRegistered(studentId) {
        bytes32 studentHash = keccak256(abi.encodePacked(studentId));
        bytes32 attendanceKey = keccak256(abi.encodePacked(sessionId, studentId));
        
        // Check if already marked
        require(!attendanceMarked[attendanceKey], "Attendance already marked for this session");
        
        // Mark as processed
        attendanceMarked[attendanceKey] = true;
        
        // Decrement tokens (don't go below 0)
        uint256 currentBalance = studentTokens[studentHash].balance;
        uint256 penalty = currentBalance >= ABSENCE_PENALTY ? ABSENCE_PENALTY : currentBalance;
        
        studentTokens[studentHash].balance -= penalty;
        studentTokens[studentHash].totalSpent += penalty;
        
        emit TokenDecremented(
            studentHash,
            studentId,
            penalty,
            studentTokens[studentHash].balance,
            reason,
            block.timestamp
        );
    }
    
    /**
     * @dev Verify if an attendance record exists and is valid
     * @param recordHash The hash of the record to verify
     * @return exists Whether the record exists
     * @return isValid Whether the attendance was valid
     */
    function verifyAttendance(bytes32 recordHash) public view returns (bool exists, bool isValid) {
        AttendanceRecord memory record = records[recordHash];
        exists = record.timestamp > 0;
        isValid = record.isValid;
        return (exists, isValid);
    }
    
    /**
     * @dev Check if attendance is already marked for a session
     * @param sessionId The ID of the session
     * @param studentId The ID of the student
     * @return marked Whether attendance is already marked
     */
    function isAttendanceMarked(
        string memory sessionId,
        string memory studentId
    ) public view returns (bool marked) {
        bytes32 attendanceKey = keccak256(abi.encodePacked(sessionId, studentId));
        return attendanceMarked[attendanceKey];
    }

    // ============ Utility Functions ============
    
    /**
     * @dev Get the total number of attendance records
     * @return count The number of records
     */
    function getRecordCount() public view returns (uint256) {
        return recordHashes.length;
    }
    
    /**
     * @dev Get student token info
     * @param studentId The unique ID of the student
     * @return balance Current balance
     * @return totalEarned Total tokens earned
     * @return totalSpent Total tokens spent/penalized
     */
    function getStudentTokenInfo(string memory studentId) public view returns (
        uint256 balance,
        uint256 totalEarned,
        uint256 totalSpent
    ) {
        bytes32 studentHash = keccak256(abi.encodePacked(studentId));
        StudentToken memory token = studentTokens[studentHash];
        return (token.balance, token.totalEarned, token.totalSpent);
    }
    
    /**
     * @dev Transfer ownership
     * @param newOwner Address of new owner
     */
    function transferOwnership(address newOwner) public onlyOwner {
        require(newOwner != address(0), "Invalid address");
        owner = newOwner;
    }
}
