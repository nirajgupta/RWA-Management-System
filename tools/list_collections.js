const dotenv = require('dotenv');
dotenv.config();
const mongoose = require('mongoose');

(async function(){
  try{
    if(!process.env.MONGO_URI){
      console.error('MONGO_URI not set in environment');
      process.exit(2);
    }
    const conn = await mongoose.connect(process.env.MONGO_URI, { useNewUrlParser: true, useUnifiedTopology: true });
    const db = conn.connection.db;
    console.log('Connected to host:', conn.connection.host);
    console.log('Database name:', db.databaseName);
    const cols = await db.listCollections().toArray();
    if(!cols || cols.length===0){
      console.log('No collections found in this database.');
    } else {
      console.log('Collections:');
      cols.forEach(c => console.log(' -', c.name));
    }
    await mongoose.disconnect();
    process.exit(0);
  }catch(err){
    console.error('Error:', err && err.message ? err.message : err);
    process.exit(1);
  }
})();