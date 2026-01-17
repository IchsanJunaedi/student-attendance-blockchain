export default function StudentDashboard() {
    return (
        <main className="min-h-screen bg-gray-50">
            <div className="container mx-auto px-4 py-8">
                <header className="mb-8">
                    <h1 className="text-3xl font-bold text-gray-800">Student Dashboard</h1>
                    <p className="text-gray-600">Welcome to your attendance portal</p>
                </header>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {/* Placeholder Cards */}
                    <div className="bg-white rounded-lg shadow-md p-6">
                        <h2 className="text-xl font-semibold text-gray-800 mb-2">
                            Attendance Summary
                        </h2>
                        <p className="text-gray-500">View your attendance statistics</p>
                    </div>

                    <div className="bg-white rounded-lg shadow-md p-6">
                        <h2 className="text-xl font-semibold text-gray-800 mb-2">
                            Today&apos;s Classes
                        </h2>
                        <p className="text-gray-500">Check your schedule for today</p>
                    </div>

                    <div className="bg-white rounded-lg shadow-md p-6">
                        <h2 className="text-xl font-semibold text-gray-800 mb-2">
                            Token Balance
                        </h2>
                        <p className="text-gray-500">View your attendance tokens</p>
                    </div>
                </div>

                <div className="mt-8">
                    <a
                        href="/student/attendance"
                        className="inline-block px-6 py-3 bg-blue-600 text-white rounded-lg font-semibold hover:bg-blue-700 transition"
                    >
                        Mark Attendance
                    </a>
                </div>
            </div>
        </main>
    );
}
