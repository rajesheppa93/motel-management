const express = require('express');
const db = require('../db');
const { authenticate, adminOnly } = require('../middleware/auth');

const router = express.Router();
router.use(authenticate);

router.get('/', (req, res) => {
  db.query('SELECT * FROM rooms ORDER BY room_number', (err, results) => {
    if (err) return res.status(500).json({ error: 'Database error' });
    res.json(results);
  });
});

router.get('/available', (req, res) => {
  db.query("SELECT * FROM rooms WHERE status = 'available' ORDER BY room_number", (err, results) => {
    if (err) return res.status(500).json({ error: 'Database error' });
    res.json(results);
  });
});

router.post('/', adminOnly, (req, res) => {
  const { room_number, type, rate_per_night } = req.body;
  if (!room_number || !type || !rate_per_night) {
    return res.status(400).json({ error: 'Room number, type, and rate are required' });
  }

  db.query(
    'INSERT INTO rooms (room_number, type, rate_per_night) VALUES (?, ?, ?)',
    [room_number, type, rate_per_night],
    (err, result) => {
      if (err) {
        if (err.code === 'ER_DUP_ENTRY') return res.status(400).json({ error: 'Room number already exists' });
        return res.status(500).json({ error: 'Database error' });
      }
      res.status(201).json({ id: result.insertId, message: 'Room added successfully' });
    }
  );
});

router.put('/:id', adminOnly, (req, res) => {
  const { room_number, type, rate_per_night, status } = req.body;
  db.query(
    'UPDATE rooms SET room_number=?, type=?, rate_per_night=?, status=? WHERE id=?',
    [room_number, type, rate_per_night, status, req.params.id],
    (err) => {
      if (err) return res.status(500).json({ error: 'Database error' });
      res.json({ message: 'Room updated successfully' });
    }
  );
});

router.delete('/:id', adminOnly, (req, res) => {
  db.query('DELETE FROM rooms WHERE id = ?', [req.params.id], (err) => {
    if (err) return res.status(500).json({ error: 'Database error' });
    res.json({ message: 'Room deleted' });
  });
});

module.exports = router;
