const express = require('express');
const session = require('express-session');
const bcrypt = require('bcryptjs');
const fs = require('fs');
const path = require('path');

const app = express();
// Railway იყენებს process.env.PORT-ს
const PORT = process.env.PORT || 3000;

// ⚠️ მონაცემების შესანახი ადგილი Railway-ისთვის
const DATA_DIR = fs.existsSync('/data') ? '/data' : __dirname;
const DATA_FILE = path.join(DATA_DIR, 'data.json');

let db;
if (fs.existsSync(DATA_FILE)) {
  db = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
} else {
  db = {
    users: [],
    orders: [],
    products: [
      { id: 1, title: 'ჭკვიანი 12V 6A აკუმულატორის დამტენი', category: 'electronics', price: 69, compare: 95, img: 'https://img.kwcdn.com/product/fancy/364c382d-3fa3-409c-b638-c0df8fc39590.jpg', desc: 'LCD ეკრანიანი იმპულსური დამტენი' },
      { id: 2, title: 'საბურავების ბზინვარების აპლიკატორი', category: 'care', price: 19, compare: 28, img: 'https://img.kwcdn.com/product/fancy/034df64b-39bd-4d8e-8a6b-503b793c9144.jpg', desc: 'მრავალჯერადი ღრუბელი-ბოთლი' },
      { id: 3, title: 'კარბონის გასაღების ჩასადები', category: 'interior', price: 25, compare: 36, img: 'https://img.kwcdn.com/product/fancy/e6bafb2e-d746-4e0b-9bed-2448c571e5ac.jpg', desc: 'ABS კარბონის ტექსტურა' },
      { id: 6, title: '110,000 RPM ტურბო ჰაერის საბერი', category: 'care', price: 65, compare: 89, img: 'https://img.kwcdn.com/product/fancy/0e076c8f-b033-498d-b961-d680eaa0b980.jpg', desc: 'მძლავრი ტურბო საბერი Type-C' }
    ],
    settings: {
      payout: { cardNumber: '5992 38 05 5', holder: 'AutoPulse GE', iban: 'GE00TB0000000000000000', bankName: 'TBC Bank' },
      whatsapp: '995599238055'
    },
    admin: { passwordHash: bcrypt.hashSync('admin123', 10) } // საწყისი პაროლი: admin123
  };
  fs.writeFileSync(DATA_FILE, JSON.stringify(db, null, 2));
}

function save() { fs.writeFileSync(DATA_FILE, JSON.stringify(db, null, 2)); }

app.use(express.json());
app.use(session({
  secret: 'autopulse-secret-2024',
  resave: false,
  saveUninitialized: false,
  cookie: { maxAge: 30 * 24 * 60 * 60 * 1000 }
}));
app.use(express.static(path.join(__dirname, 'public')));

// --- API ---
app.get('/api/products', (req, res) => res.json(db.products));
app.get('/api/settings', (req, res) => res.json(db.settings));

app.post('/api/orders', (req, res) => {
  const { items, customer, payment } = req.body;
  let subtotal = 0;
  const orderItems = items.map(i => {
    const p = db.products.find(x => x.id === Number(i.productId));
    const price = p ? p.price : Number(i.price);
    subtotal += price * Number(i.quantity);
    return { title: p ? p.title : i.title, price, quantity: Number(i.quantity) };
  });
  const delivery = subtotal >= 80 ? 0 : 5;
  const order = {
    id: 'ORD-' + Date.now().toString().slice(-6),
    customer, items: orderItems, subtotal, delivery, total: subtotal + delivery,
    payment: payment || 'card', status: 'pending', tracking: 'TRK-GE-' + Date.now().toString().slice(-6),
    createdAt: new Date().toISOString()
  };
  db.orders.push(order);
  save();
  res.json({ order });
});

app.post('/api/admin/login', async (req, res) => {
  const ok = await bcrypt.compare(req.body.password || '', db.admin.passwordHash);
  if (!ok) return res.status(401).json({ error: 'არასწორი პაროლი' });
  req.session.isAdmin = true;
  res.json({ ok: true });
});

app.get('/api/admin/check', (req, res) => res.json({ authed: !!req.session.isAdmin }));

app.get('/api/admin/data', (req, res) => {
  if (!req.session.isAdmin) return res.status(401).json({ error: 'ავტორიზაცია საჭიროა' });
  res.json({ orders: [...db.orders].reverse(), settings: db.settings });
});

app.patch('/api/admin/orders/:id', (req, res) => {
  if (!req.session.isAdmin) return res.status(401).json({ error: 'ავტორიზაცია საჭიროა' });
  const order = db.orders.find(o => o.id === req.params.id);
  if (order) { order.status = req.body.status; save(); }
  res.json({ ok: true });
});

app.put('/api/admin/settings', (req, res) => {
  if (!req.session.isAdmin) return res.status(401).json({ error: 'ავტორიზაცია საჭიროა' });
  db.settings = { ...db.settings, ...req.body };
  save();
  res.json({ ok: true });
});

app.listen(PORT, () => {
  console.log('====================================');
  console.log('✅ AutoPulse GE მუშაობს!');
  console.log('🛍️ მაღაზია: http://localhost:' + PORT);
  console.log('⚙️ ადმინი:  http://localhost:' + PORT + '/admin.html (პაროლი: admin123)');
  console.log('====================================');
});