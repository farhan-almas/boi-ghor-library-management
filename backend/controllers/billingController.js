const pool = require('../config/db');
const { HttpError, wrap } = require('../utils/http');
const { text, int } = require('../utils/validate');
const { today } = require('../utils/dates');
const { notify } = require('../services/notifications');

// Marks bills paid and records one payment each. Caller holds the row locks.
async function settle(conn, bills, method) {
  for (const bill of bills) {
    await conn.query("UPDATE billing SET payment_status = 'paid', payment_date = ? WHERE billing_id = ?", [today(), bill.billing_id]);
    await conn.query('INSERT INTO payments (user_id, billing_id, amount, payment_method) VALUES (?, ?, ?, ?)',
      [bill.user_id, bill.billing_id, bill.amount, method]);
  }
  return bills.reduce((sum, bill) => sum + Number(bill.amount), 0);
}

exports.getBilling = wrap(async (req, res) => {
  const userId = req.user.user_id;

  const [history] = await pool.query(
    `SELECT bi.billing_id, bi.amount, bi.payment_status, bi.payment_date, bi.reason, bi.created_at,
            b.title AS book_title
     FROM billing bi
     JOIN issued_books ib ON bi.issue_id = ib.issue_id
     JOIN books b ON ib.book_id = b.book_id
     WHERE bi.user_id = ?
     ORDER BY bi.created_at DESC`,
    [userId]
  );

  const [[summary]] = await pool.query(
    `SELECT
       COALESCE(SUM(amount), 0) AS total_fine,
       COALESCE(SUM(CASE WHEN payment_status = 'paid' THEN amount ELSE 0 END), 0) AS paid_amount,
       COALESCE(SUM(CASE WHEN payment_status != 'paid' THEN amount ELSE 0 END), 0) AS outstanding_amount
     FROM billing WHERE user_id = ?`,
    [userId]
  );

  const [[lastPayment]] = await pool.query(
    `SELECT payment_date, amount FROM payments WHERE user_id = ? ORDER BY payment_date DESC LIMIT 1`,
    [userId]
  );

  res.json({
    summary: {
      total_fine: parseFloat(summary.total_fine),
      paid_amount: parseFloat(summary.paid_amount),
      outstanding_amount: parseFloat(summary.outstanding_amount),
      last_payment: lastPayment || null,
    },
    history,
  });
});

exports.payFine = wrap(async (req, res) => {
  const billingId = int(req.params.id, 'Invoice');
  await pool.withTransaction(async (conn) => {
    const [[bill]] = await conn.query('SELECT * FROM billing WHERE billing_id = ? AND user_id = ? FOR UPDATE', [billingId, req.user.user_id]);
    if (!bill) throw new HttpError(404, 'Billing record not found');
    if (bill.payment_status === 'paid') throw new HttpError(400, 'Fine already paid');
    await settle(conn, [bill], 'Simulated Payment');
  });
  res.json({ message: 'Fine paid successfully' });
});

exports.checkout = wrap(async (req, res) => {
  const ids = [...new Set(Array.isArray(req.body.billing_ids) ? req.body.billing_ids.map(Number).filter(Number.isInteger) : [])];
  if (!ids.length || ids.length > 100) throw new HttpError(400, 'Select at least one unpaid invoice');
  const method = text(req.body.payment_method, 'Payment method', { max: 50, required: false }) || 'Simulated Payment';

  const amount = await pool.withTransaction(async (conn) => {
    const [bills] = await conn.query(
      "SELECT * FROM billing WHERE user_id = ? AND billing_id IN (?) AND payment_status != 'paid' FOR UPDATE",
      [req.user.user_id, ids]
    );
    if (bills.length !== ids.length) throw new HttpError(400, 'One or more invoices are invalid or already paid');
    return settle(conn, bills, method);
  });
  res.json({ message: 'Checkout completed successfully', amount, payment_method: method });
});

exports.listFines = wrap(async (req, res) => {
  const [rows] = await pool.query(
    `SELECT bi.billing_id, bi.amount, bi.payment_status, bi.payment_date, bi.reason, bi.created_at,
            u.user_id, u.name AS user_name, u.email, u.role AS user_role, b.title AS book_title
     FROM billing bi
     JOIN users u ON u.user_id = bi.user_id
     JOIN issued_books ib ON ib.issue_id = bi.issue_id
     JOIN books b ON b.book_id = ib.book_id
     ORDER BY bi.payment_status = 'paid', bi.created_at DESC`
  );
  res.json(rows);
});

exports.markPaid = wrap(async (req, res) => {
  const billingId = int(req.params.id, 'Invoice');
  await pool.withTransaction(async (conn) => {
    const [[bill]] = await conn.query('SELECT * FROM billing WHERE billing_id = ? FOR UPDATE', [billingId]);
    if (!bill) throw new HttpError(404, 'Billing record not found');
    if (bill.payment_status === 'paid') throw new HttpError(400, 'Fine already paid');
    await settle(conn, [bill], 'Cash at Library');
    await notify(conn, bill.user_id, 'Fine received', `The library recorded your payment of ৳${Number(bill.amount).toFixed(2)}.`, '/billing');
  });
  res.json({ message: 'Fine marked as paid' });
});
