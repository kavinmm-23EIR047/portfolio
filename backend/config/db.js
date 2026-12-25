import mongoose from 'mongoose';
import { notify } from '../utils/alertPipeline.js';

const RETRY_MS = 30000;

/** Connects, and keeps retrying so monitoring can still send alerts during a database outage. */
const connectDB = async () => {
  try {
    const conn = await mongoose.connect(process.env.MONGODB_URI);
    console.log(`✅ MongoDB Connected: ${conn.connection.host}`);
  } catch (error) {
    console.warn(`❌ Error connecting to MongoDB: ${error.message}`);
    notify({
      projectName: 'AK Webflair Central Backend',
      level: 'critical',
      type: 'DATABASE_DOWN',
      message: error.message,
    });
    setTimeout(connectDB, RETRY_MS);
  }
};

export default connectDB;
