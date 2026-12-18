const mongoose = require('mongoose');
const { MONGODB_URI } = require('./env');

async function connectDB(uri = MONGODB_URI) {
  if (!uri) throw new Error('MONGODB_URI is not set (see .env.example)');
  mongoose.set('strictQuery', true);
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 10000 });
  console.log('MongoDB connected');
}
module.exports = connectDB;
