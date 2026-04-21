const express = require('express');
const db = require('../db');
const { authenticate } = require('../middleware/auth');

const router = express.Router();
router.use(authenticate);

function generateReceiptNumber() {
  const d = new Date();
  const date = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
  const rand = Math.floor(Math.random() * 9000) + 1000;
  return `RCP${date}-${rand}`;
}

const PAYMENT_SELECT = `
  SELECT p.*,
         b.check_in, b.check_out, b.id as booking_id,
         c.name as customer_name, c.phone as customer_phone,
         c.email as customer_email, c.id_number, c.address as customer_address,
         r.room_number, r.type as room_type, r.rate_per_night,
         DATEDIFF(b.check_out, b.check_in) as nights,
         DATEDIFF(b.check_out, b.check_in) * r.rate_per_night as total_amount
  FROM payments p
  JOIN bookings b ON p.booking_id = b.id
  JOIN customers c ON b.customer_id = c.id
  JOIN rooms r ON b.room_id = r.id
`;

router.get('/', (req, res) => {
  db.query(`${PAYMENT_SELECT} ORDER BY p.payment_date DESC`, (err, results) => {
    if (err) return res.status(500).json({ error: 'Database error' });
    res.json(results);
  });
});

router.get('/:id', (req, res) => {
  db.query(`${PAYMENT_SELECT} WHERE p.id = ?`, [req.params.id], (err, results) => {
    if (err) return res.status(500).json({ error: 'Database error' });
    if (!results.length) return res.status(404).json({ error: 'Payment not found' });

    const payment = results[0];

    // Get all payments for this booking to calculate total paid and balance
    db.query(
      'SELECT COALESCE(SUM(amount), 0) as total_paid FROM payments WHERE booking_id = ?',
      [payment.booking_id],
      (err2, sumResult) => {
        if (err2) return res.status(500).json({ error: 'Database error' });
        payment.total_paid = parseFloat(sumResult[0].total_paid);
        payment.balance = parseFloat(payment.total_amount) - payment.total_paid;
        res.json(payment);
      }
    );
  });
});

router.post('/', (req, res) => {
  const { booking_id, amount, payment_method, notes } = req.body;
  if (!booking_id || !amount || !payment_method) {
    return res.status(400).json({ error: 'Booking ID, amount, and payment method are required' });
  }
  if (parseFloat(amount) <= 0) {
    return res.status(400).json({ error: 'Amount must be greater than zero' });
  }

  const receipt_number = generateReceiptNumber();

  db.query(
    'INSERT INTO payments (booking_id, amount, payment_method, notes, receipt_number) VALUES (?, ?, ?, ?, ?)',
    [booking_id, amount, payment_method, notes || null, receipt_number],
    (err, result) => {
      if (err) return res.status(500).json({ error: 'Database error' });
      res.status(201).json({
        id: result.insertId,
        receipt_number,
        message: 'Payment recorded successfully'
      });
    }
  );
});

module.exports = router;
