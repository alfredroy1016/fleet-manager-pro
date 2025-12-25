import express from 'express';
import cors from 'cors';
import mongoose from 'mongoose';
import dotenv from 'dotenv';

import authRoutes from './routes/auth.js';
import apiRoutes from './routes/api.js';

dotenv.config();

const app = express();
app.use(cors());
app.use(express.json());

app.get('/', (req, res) => res.json({ status: 'ok' }));

app.use('/auth', authRoutes);
app.use('/api', apiRoutes);

const PORT = process.env.PORT || 4000;

async function start() {
  try {
    const mongoUri = process.env.MONGO_URI;

    if (!mongoUri) {
      console.warn('⚠️ MONGO_URI not provided — demo mode');
    } else {
      await mongoose.connect(mongoUri);
      console.log('✅ MongoDB connected');

      // ---- Admin seed ----
      try {
        console.log('Starting admin seed...');
        const { default: User } = await import('./models/User.js');
        const bcrypt = (await import('bcryptjs')).default;

        const adminUser = process.env.ADMIN_USERNAME;
        const adminPass = process.env.ADMIN_PASSWORD;

        if (adminUser && adminPass) {
          const exists = await User.findOne({ username: adminUser });
          if (!exists) {
            const passwordHash = await bcrypt.hash(adminPass, 10);
            await new User({
              username: adminUser,
              passwordHash,
              role: 'admin',
              name: 'Admin'
            }).save();
            console.log(`✅ Admin user '${adminUser}' seeded`);
          }
        }

        // ---- Demo data seed ----
        console.log('Starting driver seed...');
        const { default: Driver } = await import('./models/Driver.js');
        const { default: Trip } = await import('./models/Trip.js');

        const driversCount = await Driver.countDocuments();
        console.log(`Driver count: ${driversCount}`);
        if (driversCount === 0) {
          const bcrypt = (await import('bcryptjs')).default;

          // Driver data with mobile as password
          const driverData = [
            { username: 'rahim', name: 'Rahim Kumar', mobile: '9876543210', dl: 'TN12 3456789', vehicle: 'TN22 AB 1234', pending: 200 },
            { username: 'sarath', name: 'Sarath Kumar', mobile: '9876543211', dl: 'KL05 1234567', vehicle: 'KL05 CD 8899', uberReimbursement: 150 },
            { username: 'ajith', name: 'Ajith Kumar', mobile: '9876543212', dl: 'TN11 9876543', vehicle: 'TN11 EF 5678', pending: 500 }
          ];

          // Create driver user accounts (password = mobile number)
          for (const drvData of driverData) {
            const existing = await User.findOne({ username: drvData.username });
            if (!existing) {
              const passwordHash = await bcrypt.hash(drvData.mobile, 10); // Use mobile as password
              await new User({
                username: drvData.username,
                passwordHash,
                role: 'driver',
                name: drvData.name,
                vehicle: drvData.vehicle
              }).save();
              console.log(`✅ Driver user '${drvData.username}' seeded (password: ${drvData.mobile})`);
            }
          }

          const d1 = await new Driver({
            name: driverData[0].name,
            mobile: driverData[0].mobile,
            dl: driverData[0].dl,
            vehicle: driverData[0].vehicle,
            pending: driverData[0].pending
          }).save();

          const d2 = await new Driver({
            name: driverData[1].name,
            mobile: driverData[1].mobile,
            dl: driverData[1].dl,
            vehicle: driverData[1].vehicle,
            uberReimbursement: driverData[1].uberReimbursement
          }).save();

          const d3 = await new Driver({
            name: driverData[2].name,
            mobile: driverData[2].mobile,
            dl: driverData[2].dl,
            vehicle: driverData[2].vehicle,
            pending: driverData[2].pending
          }).save();

          await new Trip({
            date: new Date('2025-01-25'),
            driver: d1._id,
            totalTrips: 8,
            earnings: 1350,
            cash: 700,
            uberAmount: 0,
            driverAmount: 650
          }).save();

          await new Trip({
            date: new Date('2025-01-25'),
            driver: d2._id,
            totalTrips: 10,
            earnings: 1450,
            cash: 1600,
            uberAmount: 150,
            driverAmount: 1450
          }).save();

          await new Trip({
            date: new Date('2025-01-24'),
            driver: d3._id,
            totalTrips: 7,
            earnings: 1200,
            cash: 600,
            uberAmount: 0,
            driverAmount: 600
          }).save();

          console.log('✅ Demo drivers and trips seeded');
        }
      } catch (e) {
        console.warn('⚠️ Seeding skipped:', e.message);
        console.error('Full error:', e);
      }
    }

    if (process.env.NODE_ENV !== 'test') {
      app.listen(PORT, () => {
        console.log(`🚀 Backend listening on http://localhost:${PORT}`);
      });
    }
  } catch (err) {
    console.error('❌ Failed to start server:', err.message);
    process.exit(1);
  }
}

if (process.env.NODE_ENV !== 'test') start();

// graceful shutdown
process.on('SIGINT', async () => {
  try {
    await mongoose.disconnect();
    console.log('MongoDB disconnected');
  } catch (e) {
    console.warn('Error during Mongo disconnect', e.message);
  }
  process.exit(0);
});

export { app, start };
