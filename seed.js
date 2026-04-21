const bcrypt = require('bcrypt');
const db = require('./db');

async function seed() {
  const hash = await bcrypt.hash('admin123', 10);

  db.query(
    "INSERT IGNORE INTO staff (username, password_hash, name, role) VALUES (?, ?, ?, ?)",
    ['admin', hash, 'Admin User', 'admin'],
    (err) => {
      if (err) { console.error('Seed error:', err); process.exit(1); }
      console.log('Admin created — username: admin  password: admin123');
    }
  );

  const receptionHash = await bcrypt.hash('staff123', 10);
  db.query(
    "INSERT IGNORE INTO staff (username, password_hash, name, role) VALUES (?, ?, ?, ?)",
    ['reception', receptionHash, 'Front Desk Staff', 'receptionist'],
    (err) => {
      if (err) { console.error('Seed error:', err); process.exit(1); }
      console.log('Receptionist created — username: reception  password: staff123');

      // Sample rooms
      const rooms = [
        ['101', 'single', 50.00],
        ['102', 'single', 50.00],
        ['201', 'double', 80.00],
        ['202', 'double', 80.00],
        ['301', 'suite', 150.00],
      ];
      rooms.forEach(([num, type, rate]) => {
        db.query(
          "INSERT IGNORE INTO rooms (room_number, type, rate_per_night) VALUES (?, ?, ?)",
          [num, type, rate],
          (err) => { if (err) console.error('Room seed error:', err); }
        );
      });

      console.log('Sample rooms added (101, 102, 201, 202, 301)');
      setTimeout(() => process.exit(0), 500);
    }
  );
}

seed();
