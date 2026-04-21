const express = require('express');
const db = require('../db');
const { authenticate } = require('../middleware/auth');

const router = express.Router();
router.use(authenticate);

router.get('/stats', (req, res) => {
  const queries = {
    totalRooms: 'SELECT COUNT(*) as count FROM rooms',
    available: "SELECT COUNT(*) as count FROM rooms WHERE status = 'available'",
    occupied: "SELECT COUNT(*) as count FROM rooms WHERE status = 'occupied'",
    activeBookings: "SELECT COUNT(*) as count FROM bookings WHERE status = 'active'",
    todayCheckins: "SELECT COUNT(*) as count FROM bookings WHERE check_in = CURDATE() AND status != 'cancelled'",
    todayCheckouts: "SELECT COUNT(*) as count FROM bookings WHERE check_out = CURDATE() AND status = 'active'",
    monthRevenue: "SELECT COALESCE(SUM(amount), 0) as total FROM payments WHERE MONTH(payment_date) = MONTH(NOW()) AND YEAR(payment_date) = YEAR(NOW())"
  };

  const results = {};
  const keys = Object.keys(queries);
  let done = 0;

  keys.forEach((key) => {
    db.query(queries[key], (err, rows) => {
      if (err) return res.status(500).json({ error: 'Database error' });
      results[key] = rows[0].count !== undefined ? rows[0].count : rows[0].total;
      done++;
      if (done === keys.length) res.json(results);
    });
  });
});

router.get('/recent-bookings', (req, res) => {
  const query = `
    SELECT b.id, b.check_in, b.check_out, b.status,
           c.name as customer_name, r.room_number, r.type as room_type,
           DATEDIFF(b.check_out, b.check_in) * r.rate_per_night as total_amount
    FROM bookings b
    JOIN customers c ON b.customer_id = c.id
    JOIN rooms r ON b.room_id = r.id
    ORDER BY b.created_at DESC
    LIMIT 5
  `;
  db.query(query, (err, results) => {
    if (err) return res.status(500).json({ error: 'Database error' });
    res.json(results);
  });
});

router.get('/recent-payments', (req, res) => {
  const query = `
    SELECT p.id, p.amount, p.payment_method, p.receipt_number, p.payment_date,
           c.name as customer_name, r.room_number
    FROM payments p
    JOIN bookings b ON p.booking_id = b.id
    JOIN customers c ON b.customer_id = c.id
    JOIN rooms r ON b.room_id = r.id
    ORDER BY p.payment_date DESC
    LIMIT 5
  `;
  db.query(query, (err, results) => {
    if (err) return res.status(500).json({ error: 'Database error' });
    res.json(results);
  });
});

module.exports = router;
