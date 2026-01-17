export default function MarkAttendance() {
    return (
        <main className="min-h-screen bg-gray-50">
            <div className="container mx-auto px-4 py-8">
                <header className="mb-8">
                    <h1 className="text-3xl font-bold text-gray-800">Mark Attendance</h1>
                    <p className="text-gray-600">Scan QR code to record your attendance</p>
                </header>

                <div className="max-w-md mx-auto">
                    <div className="bg-white rounded-lg shadow-md p-8 text-center">
                        {/* QR Scanner Placeholder */}
                        <div className="w-64 h-64 mx-auto bg-gray-200 rounded-lg flex items-center justify-center mb-6">
                            <span className="text-gray-400 text-lg">QR Scanner</span>
                        </div>

                        <p className="text-gray-600 mb-4">
                            Position the QR code within the frame to scan
                        </p>

                        <button className="w-full px-6 py-3 bg-blue-600 text-white rounded-lg font-semibold hover:bg-blue-700 transition disabled:bg-gray-400">
                            Start Scanner
                        </button>
                    </div>

                    <div className="mt-6 text-center">
                        <a
                            href="/student/dashboard"
                            className="text-blue-600 hover:underline"
                        >
                            ← Back to Dashboard
                        </a>
                    </div>
                </div>
            </div>
        </main>
    );
}
