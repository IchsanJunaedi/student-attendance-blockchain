export default function LandingPage() {
  return (
    <main className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-600 to-indigo-800">
      <div className="text-center text-white">
        <h1 className="text-4xl font-bold mb-4">
          Sistem Presensi Digital STMIK Tazkia
        </h1>
        <p className="text-xl text-blue-100 mb-8">
          Blockchain-based Student Attendance System
        </p>
        <div className="space-x-4">
          <a
            href="/student/dashboard"
            className="inline-block px-6 py-3 bg-white text-blue-600 rounded-lg font-semibold hover:bg-blue-50 transition"
          >
            Student Portal
          </a>
          <a
            href="/lecturer/dashboard"
            className="inline-block px-6 py-3 bg-blue-500 text-white rounded-lg font-semibold hover:bg-blue-400 transition"
          >
            Lecturer Portal
          </a>
          <a
            href="/admin/dashboard"
            className="inline-block px-6 py-3 bg-indigo-500 text-white rounded-lg font-semibold hover:bg-indigo-400 transition"
          >
            Admin Portal
          </a>
        </div>
      </div>
    </main>
  );
}
