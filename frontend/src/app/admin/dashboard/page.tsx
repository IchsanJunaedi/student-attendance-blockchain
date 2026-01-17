export default function AdminDashboard() {
    return (
        <main className="min-h-screen bg-gray-50">
            <div className="container mx-auto px-4 py-8">
                <header className="mb-8">
                    <h1 className="text-3xl font-bold text-gray-800">Admin Dashboard</h1>
                    <p className="text-gray-600">System administration and management</p>
                </header>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                    {/* Placeholder Cards */}
                    <div className="bg-white rounded-lg shadow-md p-6">
                        <h2 className="text-xl font-semibold text-gray-800 mb-2">
                            Users
                        </h2>
                        <p className="text-gray-500">Manage students and lecturers</p>
                    </div>

                    <div className="bg-white rounded-lg shadow-md p-6">
                        <h2 className="text-xl font-semibold text-gray-800 mb-2">
                            Courses
                        </h2>
                        <p className="text-gray-500">Manage course catalog</p>
                    </div>

                    <div className="bg-white rounded-lg shadow-md p-6">
                        <h2 className="text-xl font-semibold text-gray-800 mb-2">
                            Blockchain
                        </h2>
                        <p className="text-gray-500">View blockchain transactions</p>
                    </div>

                    <div className="bg-white rounded-lg shadow-md p-6">
                        <h2 className="text-xl font-semibold text-gray-800 mb-2">
                            Reports
                        </h2>
                        <p className="text-gray-500">System-wide reports</p>
                    </div>
                </div>

                <div className="mt-8 grid grid-cols-1 lg:grid-cols-2 gap-6">
                    <div className="bg-white rounded-lg shadow-md p-6">
                        <h3 className="text-lg font-semibold text-gray-800 mb-4">
                            Recent Activity
                        </h3>
                        <p className="text-gray-500">Activity log will be displayed here</p>
                    </div>

                    <div className="bg-white rounded-lg shadow-md p-6">
                        <h3 className="text-lg font-semibold text-gray-800 mb-4">
                            System Status
                        </h3>
                        <p className="text-gray-500">System health metrics will be displayed here</p>
                    </div>
                </div>
            </div>
        </main>
    );
}
