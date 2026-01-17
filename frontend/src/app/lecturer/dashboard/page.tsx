export default function LecturerDashboard() {
    return (
        <main className="min-h-screen bg-gray-50">
            <div className="container mx-auto px-4 py-8">
                <header className="mb-8">
                    <h1 className="text-3xl font-bold text-gray-800">Lecturer Dashboard</h1>
                    <p className="text-gray-600">Manage your classes and attendance sessions</p>
                </header>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {/* Placeholder Cards */}
                    <div className="bg-white rounded-lg shadow-md p-6">
                        <h2 className="text-xl font-semibold text-gray-800 mb-2">
                            My Courses
                        </h2>
                        <p className="text-gray-500">View and manage your courses</p>
                    </div>

                    <div className="bg-white rounded-lg shadow-md p-6">
                        <h2 className="text-xl font-semibold text-gray-800 mb-2">
                            Active Sessions
                        </h2>
                        <p className="text-gray-500">Currently running attendance sessions</p>
                    </div>

                    <div className="bg-white rounded-lg shadow-md p-6">
                        <h2 className="text-xl font-semibold text-gray-800 mb-2">
                            Attendance Reports
                        </h2>
                        <p className="text-gray-500">View attendance statistics</p>
                    </div>
                </div>

                <div className="mt-8">
                    <button className="px-6 py-3 bg-green-600 text-white rounded-lg font-semibold hover:bg-green-700 transition">
                        Create New Session
                    </button>
                </div>
            </div>
        </main>
    );
}
