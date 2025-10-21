import express from 'express';
const router = express.Router();

const users = [
  { id: '1', name: 'Admin', email: 'admin@example.com', role: 'admin', password: 'admin' },
  { id: '2', name: 'Student', email: 'student@example.com', role: 'student', password: 'student' }
];

router.post('/login', (req, res) => {
  const { email, password } = req.body || {};
  const user = users.find(u => u.email === email && u.password === password);
  if (!user) return res.status(401).json({ error: 'Invalid credentials' });
  res.json({ id: user.id, name: user.name, role: user.role, email: user.email, token: 'demo-token' });
});

export default router;
