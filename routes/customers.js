const express = require('express');
const db = require('../db');
const { authenticate } = require('../middleware/auth');

const router = express.Router();
router.use(authenticate);

router.get('/', (req, res) => {
  const search = req.query.search ? `%${req.query.search}%` : null;
  const query = search
    ? 'SELECT * FROM customers WHERE name LIKE ? OR phone LIKE ? OR id_number LIKE ? ORDER BY created_at DESC'
    : 'SELECT * FROM customers ORDER BY created_at DESC';
  const params = search ? [search, search, search] : [];

  db.query(query, params, (err, results) => {
    if (err) return res.status(500).json({ error: 'Database error' });
    res.json(results);
  });
});

router.get('/:id', (req, res) => {
  db.query('SELECT * FROM customers WHERE id = ?', [req.params.id], (err, results) => {
    if (err) return res.status(500).json({ error: 'Database error' });
    if (!results.length) return res.status(404).json({ error: 'Customer not found' });
    res.json(results[0]);
  });
});

router.post('/', (req, res) => {
  const { name, id_number, phone, email, address } = req.body;
  if (!name || !id_number || !phone) {
    return res.status(400).json({ error: 'Name, ID number, and phone are required' });
  }

  db.query(
    'INSERT INTO customers (name, id_number, phone, email, address) VALUES (?, ?, ?, ?, ?)',
    [name, id_number, phone, email || null, address || null],
    (err, result) => {
      if (err) return res.status(500).json({ error: 'Database error' });
      res.status(201).json({ id: result.insertId, message: 'Customer registered successfully' });
    }
  );
});

router.put('/:id', (req, res) => {
  const { name, id_number, phone, email, address } = req.body;
  if (!name || !id_number || !phone) {
    return res.status(400).json({ error: 'Name, ID number, and phone are required' });
  }

  db.query(
    'UPDATE customers SET name=?, id_number=?, phone=?, email=?, address=? WHERE id=?',
    [name, id_number, phone, email || null, address || null, req.params.id],
    (err) => {
      if (err) return res.status(500).json({ error: 'Database error' });
      res.json({ message: 'Customer updated successfully' });
    }
  );
});

module.exports = router;
