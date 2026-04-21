const express = require('express');
const db = require('../db');
const { authenticate } = require('../middleware/auth');

const router = express.Router();
router.use(authenticate);

const BOOKING_SELECT = `
  SELECT b.id, b.check_in, b.check_out, b.status, b.created_at,
         c.id as customer_id, c.name as customer_name, c.phone as customer_phone,
         c.id_number, c.email as customer_email, c.address as customer_address,
         r.id as room_id, r.room_number, r.type as room_type, r.rate_per_night,
         s.name as created_by_name,
         DATEDIFF(b.check_out, b.check_in) as nights,
         DATEDIFF(b.check_out, b.check_in) * r.rate_per_night as total_amount
  FROM bookings b
  JOIN customers c ON b.customer_id = c.id
  JOIN rooms r ON b.room_id = r.id
  JOIN staff s ON b.created_by = s.id
`;

router.get('/', (req, res) => {
  const { status } = req.query;
  const where = status ? `WHERE b.status = '${db.escape(status).slice(1,-1)}'` : '';
  db.query(`${BOOKING_SELECT} ${where} ORDER BY b.created_at DESC`, (err, results) => {
    if (err) return res.status(500).json({ error: 'Database error' });
    res.json(results);
  });
});

router.get('/:id', (req, res) => {
  db.query(`${BOOKING_SELECT} WHERE b.id = ?`, [req.params.id], (err, results) => {
    if (err) return res.status(500).json({ error: 'Database error' });
    if (!results.length) return res.status(404).json({ error: 'Booking not found' });
    res.json(results[0]);
  });
});

router.get('/:id/payments', (req, res) => {
  db.query(
    `SELECT b.id as booking_id,
            DATEDIFF(b.check_out, b.check_in) * r.rate_per_night as total_amount,
            COALESCE(SUM(p.amount), 0) as total_paid
     FROM bookings b
     JOIN rooms r ON b.room_id = r.id
     LEFT JOIN payments p ON p.booking_id = b.id
     WHERE b.id = ?
     GROUP BY b.id`,
    [req.params.id],
    (err, summary) => {
      if (err) return res.status(500).json({ error: 'Database error' });
      if (!summary.length) return res.status(404).json({ error: 'Booking not found' });

      db.query(
        'SELECT * FROM payments WHERE booking_id = ? ORDER BY payment_date',
        [req.params.id],
        (err2, payments) => {
          if (err2) return res.status(500).json({ error: 'Database error' });
          const { total_amount, total_paid } = summary[0];
          res.json({
            total_amount: parseFloat(total_amount),
            total_paid: parseFloat(total_paid),
            balance: parseFloat(total_amount) - parseFloat(total_paid),
            payments
          });
        }
      );
    }
  );
});

router.post('/', (req, res) => {
  const { customer_id, room_id, check_in, check_out } = req.body;
  if (!customer_id || !room_id || !check_in || !check_out) {
    return res.status(400).json({ error: 'All fields are required' });
  }
  if (new Date(check_out) <= new Date(check_in)) {
    return res.status(400).json({ error: 'Check-out must be after check-in' });
  }

  db.query("SELECT status FROM rooms WHERE id = ?", [room_id], (err, rooms) => {
    if (err) return res.status(500).json({ error: 'Database error' });
    if (!rooms.length) return res.status(404).json({ error: 'Room not found' });
    if (rooms[0].status !== 'available') {
      return res.status(400).json({ error: 'Room is not available' });
    }

    db.query(
      'INSERT INTO bookings (customer_id, room_id, check_in, check_out, created_by) VALUES (?, ?, ?, ?, ?)',
      [customer_id, room_id, check_in, check_out, req.user.id],
      (err, result) => {
        if (err) return res.status(500).json({ error: 'Database error' });
        db.query("UPDATE rooms SET status = 'occupied' WHERE id = ?", [room_id]);
        res.status(201).json({ id: result.insertId, message: 'Booking created successfully' });
      }
    );
  });
});

router.put('/:id/checkout', (req, res) => {
  db.query("SELECT * FROM bookings WHERE id = ? AND status = 'active'", [req.params.id], (err, results) => {
    if (err) return res.status(500).json({ error: 'Database error' });
    if (!results.length) return res.status(404).json({ error: 'Active booking not found' });

    const { room_id } = results[0];
    db.query("UPDATE bookings SET status = 'checked_out' WHERE id = ?", [req.params.id], (err) => {
      if (err) return res.status(500).json({ error: 'Database error' });
      db.query("UPDATE rooms SET status = 'available' WHERE id = ?", [room_id]);
      res.json({ message: 'Checked out successfully' });
    });
  });
});

router.put('/:id/cancel', (req, res) => {
  db.query("SELECT * FROM bookings WHERE id = ? AND status = 'active'", [req.params.id], (err, results) => {
    if (err) return res.status(500).json({ error: 'Database error' });
    if (!results.length) return res.status(404).json({ error: 'Active booking not found' });

    const { room_id } = results[0];
    db.query("UPDATE bookings SET status = 'cancelled' WHERE id = ?", [req.params.id], (err) => {
      if (err) return res.status(500).json({ error: 'Database error' });
      db.query("UPDATE rooms SET status = 'available' WHERE id = ?", [room_id]);
      res.json({ message: 'Booking cancelled' });
    });
  });
});

module.exports = router;
