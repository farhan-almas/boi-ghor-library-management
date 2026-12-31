module.exports = {
  name: '004-book-requests',
  async up(conn) {
    await conn.query(`CREATE TABLE IF NOT EXISTS book_requests (
      request_id INT AUTO_INCREMENT PRIMARY KEY,
      teacher_id INT NOT NULL,
      title VARCHAR(255) NOT NULL,
      author_name VARCHAR(150) NOT NULL,
      publisher VARCHAR(150) NULL,
      isbn VARCHAR(20) NULL,
      subject VARCHAR(100) NOT NULL,
      reason TEXT NOT NULL,
      notes TEXT NULL,
      status ENUM('pending','approved','rejected') NOT NULL DEFAULT 'pending',
      pending_key CHAR(64) NULL,
      admin_response TEXT NULL,
      reviewed_by INT NULL,
      reviewed_at TIMESTAMP NULL,
      added_book_id INT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      UNIQUE KEY uq_book_requests_pending (pending_key),
      KEY idx_book_requests_teacher (teacher_id, created_at),
      KEY idx_book_requests_status (status, created_at),
      FOREIGN KEY (teacher_id) REFERENCES users(user_id) ON DELETE RESTRICT,
      FOREIGN KEY (reviewed_by) REFERENCES users(user_id) ON DELETE SET NULL,
      FOREIGN KEY (added_book_id) REFERENCES books(book_id) ON DELETE SET NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);
  },
};
