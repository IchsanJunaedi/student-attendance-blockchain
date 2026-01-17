import { expect } from "chai";
import { ethers } from "hardhat";
import { Attendance } from "../typechain-types";
import { HardhatEthersSigner } from "@nomicfoundation/hardhat-ethers/signers";

describe("Attendance Contract", function () {
    let attendance: Attendance;
    let owner: HardhatEthersSigner;
    let addr1: HardhatEthersSigner;

    const STUDENT_ID = "STU001";
    const SESSION_ID = "SES001";
    const TOKEN_ID = "TKN001";

    beforeEach(async function () {
        [owner, addr1] = await ethers.getSigners();

        const AttendanceFactory = await ethers.getContractFactory("Attendance");
        attendance = await AttendanceFactory.deploy();
        await attendance.waitForDeployment();
    });

    describe("Token Minting", function () {
        it("should mint initial tokens for a student", async function () {
            await expect(attendance.mintAttendanceToken(STUDENT_ID, 0))
                .to.emit(attendance, "TokenMinted");

            const balance = await attendance.getStudentBalance(STUDENT_ID);
            expect(balance).to.equal(100n); // INITIAL_TOKEN_AMOUNT
        });

        it("should mint custom amount of tokens", async function () {
            await attendance.mintAttendanceToken(STUDENT_ID, 50);

            const balance = await attendance.getStudentBalance(STUDENT_ID);
            expect(balance).to.equal(50n);
        });

        it("should accumulate tokens on multiple mints", async function () {
            await attendance.mintAttendanceToken(STUDENT_ID, 100);
            await attendance.mintAttendanceToken(STUDENT_ID, 50);

            const balance = await attendance.getStudentBalance(STUDENT_ID);
            expect(balance).to.equal(150n);
        });

        it("should register student on first mint", async function () {
            expect(await attendance.isStudentRegistered(STUDENT_ID)).to.be.false;

            await attendance.mintAttendanceToken(STUDENT_ID, 100);

            expect(await attendance.isStudentRegistered(STUDENT_ID)).to.be.true;
        });

        it("should only allow owner to mint tokens", async function () {
            await expect(
                attendance.connect(addr1).mintAttendanceToken(STUDENT_ID, 100)
            ).to.be.revertedWith("Only owner can call this function");
        });
    });

    describe("Session Management", function () {
        it("should create a session", async function () {
            await expect(attendance.createSession(SESSION_ID))
                .to.emit(attendance, "SessionCreated");

            expect(await attendance.isSessionActive(SESSION_ID)).to.be.true;
        });

        it("should end a session", async function () {
            await attendance.createSession(SESSION_ID);

            await expect(attendance.endSession(SESSION_ID))
                .to.emit(attendance, "SessionEnded");

            expect(await attendance.isSessionActive(SESSION_ID)).to.be.false;
        });

        it("should not create duplicate sessions", async function () {
            await attendance.createSession(SESSION_ID);

            await expect(
                attendance.createSession(SESSION_ID)
            ).to.be.revertedWith("Session already exists");
        });

        it("should not end inactive session", async function () {
            await expect(
                attendance.endSession(SESSION_ID)
            ).to.be.revertedWith("Session not active");
        });
    });

    describe("Attendance Claiming", function () {
        beforeEach(async function () {
            // Register student first
            await attendance.mintAttendanceToken(STUDENT_ID, 100);
            await attendance.createSession(SESSION_ID);
        });

        it("should claim valid attendance", async function () {
            await expect(
                attendance.claimAttendance(SESSION_ID, STUDENT_ID, TOKEN_ID, true)
            ).to.emit(attendance, "AttendanceClaimed");

            // Should reward 1 token
            const balance = await attendance.getStudentBalance(STUDENT_ID);
            expect(balance).to.equal(101n); // 100 + 1 reward
        });

        it("should claim invalid attendance without reward", async function () {
            await expect(
                attendance.claimAttendance(SESSION_ID, STUDENT_ID, TOKEN_ID, false)
            ).to.emit(attendance, "InvalidAttendanceAttempt");

            // Balance should remain same
            const balance = await attendance.getStudentBalance(STUDENT_ID);
            expect(balance).to.equal(100n);
        });

        it("should not allow duplicate attendance", async function () {
            await attendance.claimAttendance(SESSION_ID, STUDENT_ID, TOKEN_ID, true);

            await expect(
                attendance.claimAttendance(SESSION_ID, STUDENT_ID, TOKEN_ID, true)
            ).to.be.revertedWith("Attendance already marked for this session");
        });

        it("should require student to be registered", async function () {
            await expect(
                attendance.claimAttendance(SESSION_ID, "UNREGISTERED", TOKEN_ID, true)
            ).to.be.revertedWith("Student not registered");
        });

        it("should mark attendance as recorded", async function () {
            expect(await attendance.isAttendanceMarked(SESSION_ID, STUDENT_ID)).to.be.false;

            await attendance.claimAttendance(SESSION_ID, STUDENT_ID, TOKEN_ID, true);

            expect(await attendance.isAttendanceMarked(SESSION_ID, STUDENT_ID)).to.be.true;
        });
    });

    describe("Absence Recording & Token Decrement", function () {
        beforeEach(async function () {
            await attendance.mintAttendanceToken(STUDENT_ID, 100);
        });

        it("should decrement tokens on absence", async function () {
            await expect(
                attendance.recordAbsence(SESSION_ID, STUDENT_ID, "Unexcused absence")
            ).to.emit(attendance, "TokenDecremented");

            const balance = await attendance.getStudentBalance(STUDENT_ID);
            expect(balance).to.equal(98n); // 100 - 2 penalty
        });

        it("should not go below zero", async function () {
            // Set balance to 1
            await attendance.mintAttendanceToken("LOW_BAL", 1);

            await attendance.recordAbsence("SES1", "LOW_BAL", "Absent");

            const balance = await attendance.getStudentBalance("LOW_BAL");
            expect(balance).to.equal(0n);
        });

        it("should not allow duplicate absence recording", async function () {
            await attendance.recordAbsence(SESSION_ID, STUDENT_ID, "Absent");

            await expect(
                attendance.recordAbsence(SESSION_ID, STUDENT_ID, "Absent again")
            ).to.be.revertedWith("Attendance already marked for this session");
        });
    });

    describe("Attendance Verification", function () {
        it("should verify existing valid attendance", async function () {
            await attendance.mintAttendanceToken(STUDENT_ID, 100);

            const tx = await attendance.claimAttendance(SESSION_ID, STUDENT_ID, TOKEN_ID, true);
            const receipt = await tx.wait();

            // Get record hash from event
            const event = receipt?.logs.find(
                (log: any) => log.fragment?.name === "AttendanceClaimed"
            );
            const recordHash = (event as any)?.args[0];

            const [exists, isValid] = await attendance.verifyAttendance(recordHash);
            expect(exists).to.be.true;
            expect(isValid).to.be.true;
        });

        it("should return false for non-existent attendance", async function () {
            const fakeHash = ethers.keccak256(ethers.toUtf8Bytes("fake"));

            const [exists, isValid] = await attendance.verifyAttendance(fakeHash);
            expect(exists).to.be.false;
            expect(isValid).to.be.false;
        });
    });

    describe("Student Token Info", function () {
        it("should return complete token info", async function () {
            await attendance.mintAttendanceToken(STUDENT_ID, 100);
            await attendance.claimAttendance(SESSION_ID, STUDENT_ID, TOKEN_ID, true);
            await attendance.recordAbsence("SES2", STUDENT_ID, "Absent");

            const [balance, totalEarned, totalSpent] = await attendance.getStudentTokenInfo(STUDENT_ID);

            expect(balance).to.equal(99n);      // 100 + 1 - 2
            expect(totalEarned).to.equal(101n); // 100 + 1
            expect(totalSpent).to.equal(2n);    // 2 penalty
        });
    });

    describe("Record Count", function () {
        it("should track record count", async function () {
            await attendance.mintAttendanceToken(STUDENT_ID, 100);

            expect(await attendance.getRecordCount()).to.equal(0n);

            await attendance.claimAttendance("SES1", STUDENT_ID, "TKN1", true);
            expect(await attendance.getRecordCount()).to.equal(1n);

            await attendance.claimAttendance("SES2", STUDENT_ID, "TKN2", true);
            expect(await attendance.getRecordCount()).to.equal(2n);
        });
    });
});
