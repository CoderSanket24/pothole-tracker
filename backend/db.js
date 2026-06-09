const { Pool } = require('pg');
const fs = require('fs');
const path = require('path');
require('dotenv').config();

const pool = new Pool({
  user: process.env.DB_USER,
  host: process.env.DB_HOST,
  database: process.env.DB_DATABASE,
  password: process.env.DB_PASSWORD,
  port: parseInt(process.env.DB_PORT || '5432', 10),
});

const query = (text, params) => pool.query(text, params);

async function initDb() {
  try {
    // Check if database tables already exist
    const checkTableQuery = `
      SELECT EXISTS (
        SELECT FROM information_schema.tables 
        WHERE table_schema = 'public' 
        AND table_name = 'reports'
      );
    `;
    const res = await pool.query(checkTableQuery);
    const tablesExist = res.rows[0].exists;

    if (!tablesExist) {
      console.log('Database tables do not exist. Executing DDL schema...');
      const schemaPath = path.join(__dirname, 'database', 'schema.sql');
      const schemaSql = fs.readFileSync(schemaPath, 'utf8');
      await pool.query(schemaSql);
      console.log('Database tables initialized and seeded successfully.');
    } else {
      console.log('PostgreSQL database verified.');
    }
  } catch (err) {
    console.error('Database connection failed or error during initialization:');
    console.error(err.message);
    console.log('Please make sure PostgreSQL service is running and database specified in .env exists.');
  }
}

module.exports = {
  pool,
  query,
  initDb
};
