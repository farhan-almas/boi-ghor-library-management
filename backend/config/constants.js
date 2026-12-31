// The single privileged administrator of the real library. Deliberately not configurable.
const ADMIN_EMAIL = 'admin@lullpathagar.edu';

// Shared, public demo logins. They only ever exist in the demo database.
const DEMO_ACCOUNTS = {
  admin: { name: 'Demo Administrator', email: 'demo.admin@lullpathagar.edu', password: 'DemoAdmin@2026', role: 'admin' },
  teacher: { name: 'Demo Teacher', email: 'demo.teacher@lullpathagar.edu', password: 'DemoTeacher@2026', role: 'teacher' },
  student: { name: 'Demo Student', email: 'demo.student@lullpathagar.edu', password: 'DemoStudent@2026', role: 'student' },
};

const LOAN_DAYS = { student: 14, teacher: 30, admin: 14 };

module.exports = { ADMIN_EMAIL, DEMO_ACCOUNTS, LOAN_DAYS };
