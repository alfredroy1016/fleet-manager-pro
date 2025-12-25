import express from 'express';
import mongoose from 'mongoose';
import auth from '../middleware/auth.js';
import Driver from '../models/Driver.js';
import Trip from '../models/Trip.js';

const router = express.Router();

/* ---------------- HELPERS ---------------- */

const isValidObjectId = (id) =>
  id && mongoose.Types.ObjectId.isValid(id);

/* ---------------- RECOMPUTE DRIVER STATS ---------------- */

async function recomputeDriverStats(driverId) {
  try {
    if (!isValidObjectId(driverId)) return null;

    const trips = await Trip.find({ driver: driverId }).lean();

    let pending = 0;
    let tripPending = 0;
    let uberReimbursement = 0;

    trips.forEach(t => {
      const driverAmount = Number(t.driverAmount || 0);
      const subscription = Number(t.subscription || 0);
      const cng = Number(t.cng || 0);
      const carRent = Number(t.carRent || 0);
      const roomRent = Number(t.roomRent || 0);
      const tripPenalty = Number(t.tripPenalty || 0);
      const uberAmount = Number(t.uberAmount || 0);

      const profit =
        driverAmount -
        subscription -
        cng -
        carRent -
        roomRent -
        tripPenalty


      if (profit < 0) pending += Math.abs(profit);
      tripPending += tripPenalty;
      uberReimbursement += uberAmount;
    });

    return await Driver.findByIdAndUpdate(
      driverId,
      { pending, tripPending, uberReimbursement },
      { new: true }
    ).lean();
  } catch (e) {
    console.error('recomputeDriverStats error', e);
    return null;
  }
}

/* ---------------- DRIVERS ---------------- */

// List drivers (admin)
router.get('/drivers', auth, async (req, res) => {
  try {
    if (req.user.role !== 'admin')
      return res.status(403).json({ message: 'Forbidden' });

    const drivers = await Driver.find().lean();
    res.json(drivers);
  } catch (e) {
    res.status(500).json({ message: 'Server error' });
  }
});

// Create driver (admin)
import bcrypt from 'bcryptjs';
import User from '../models/User.js';

router.post('/drivers', auth, async (req, res) => {
  try {
    if (req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Forbidden' });
    }

    const { name, mobile, dl, vehicle } = req.body;

    // 1️⃣ Create USER
    const passwordHash = await bcrypt.hash(mobile, 10);

    const user = await new User({
      username: name,        // 👈 login ID = name number
      passwordHash,
      role: 'driver',
      name
    }).save();

    // 2️⃣ Create DRIVER profile
    const driver = await new Driver({
      user: user._id,          // 🔗 LINK
      name,
      mobile,
      dl,
      vehicle,
      pending: 0,
      tripPending: 0,
      uberReimbursement: 0
    }).save();

    res.status(201).json({
      message: 'Driver created',
      login: {
        username: name,
        password: mobile
      },
      driver
    });

  } catch (e) {
    console.error(e);
    res.status(500).json({ message: 'Server error' });
  }
});


// Get driver by id (admin)
router.get('/drivers/:id', auth, async (req, res) => {
  const { id } = req.params;

  if (!isValidObjectId(id))
    return res.status(400).json({ message: 'Invalid driver id' });

  try {
    const driver = await Driver.findById(id).lean();
    if (!driver) return res.status(404).json({ message: 'Not found' });
    res.json(driver);
  } catch (e) {
    res.status(500).json({ message: 'Server error' });
  }
});

// Update driver (admin)
router.put('/drivers/:id', auth, async (req, res) => {
  const { id } = req.params;

  if (req.user.role !== 'admin')
    return res.status(403).json({ message: 'Forbidden' });

  if (!isValidObjectId(id))
    return res.status(400).json({ message: 'Invalid driver id' });

  try {
    const driver = await Driver.findByIdAndUpdate(id, req.body, { new: true }).lean();
    res.json(driver);
  } catch (e) {
    res.status(500).json({ message: 'Server error' });
  }
});

// Delete driver (admin)
router.delete('/drivers/:id', auth, async (req, res) => {
  const { id } = req.params;

  if (req.user.role !== 'admin')
    return res.status(403).json({ message: 'Forbidden' });

  if (!isValidObjectId(id))
    return res.status(400).json({ message: 'Invalid driver id' });

  try {
    await Driver.findByIdAndDelete(id);
    await Trip.deleteMany({ driver: id });
    res.status(204).end();
  } catch (e) {
    res.status(500).json({ message: 'Server error' });
  }
});

// Recompute driver stats (admin)
router.post('/drivers/:id/recompute', auth, async (req, res) => {
  const { id } = req.params;

  if (req.user.role !== 'admin')
    return res.status(403).json({ message: 'Forbidden' });

  const updated = await recomputeDriverStats(id);
  if (!updated) return res.status(404).json({ message: 'Driver not found' });

  res.json(updated);
});



router.get('/drivers/me', auth, async (req, res) => {
  if (req.user.role !== 'driver') {
    return res.status(403).json({ message: 'Forbidden' });
  }

  const driver = await Driver.findOne({ user: req.user.id }).lean();
  if (!driver) {
    return res.status(404).json({ message: 'Driver profile not found' });
  }

  res.json(driver);
});

/* ---------------- TRIPS ---------------- */

// List trips (admin sees all, driver sees own)
router.get('/trips', auth, async (req, res) => {
  try {
    const { driverId, date } = req.query;
    const q = {};

    if (req.user.role === 'driver') {
      // 🔥 FIX: convert user → driver
      const driver = await Driver.findOne({ user: req.user.id });

      if (!driver) {
        return res.json([]); // no driver profile yet
      }

      q.driver = driver._id;
    } 
    else if (isValidObjectId(driverId)) {
      q.driver = driverId;
    }

    if (date) {
      q.date = new Date(String(date));
    }

    const trips = await Trip.find(q)
      .populate('driver')
      .sort({ date: -1 })
      .lean();

    res.json(
      trips.map(t => ({
        ...t,
        id: t._id,
        driverId: t.driver?._id,
        driverName: t.driver?.name
      }))
    );
  } catch (err) {
    console.error('Trips fetch error:', err);
    res.status(500).json({ message: 'Server error' });
  }
});



// Create trip (admin)
router.post('/trips', auth, async (req, res) => {
  try {
    if (req.user.role !== 'admin')
      return res.status(403).json({ message: 'Forbidden' });

    const trip = new Trip(req.body);
    await trip.save();

    await recomputeDriverStats(trip.driver);

    const populated = await trip.populate('driver');

    res.status(201).json({
      ...populated.toObject(),
      id: populated._id,
      driverId: populated.driver._id,
      driverName: populated.driver.name
    });
  } catch (e) {
    res.status(500).json({ message: 'Server error' });
  }
});

// Update trip (admin)
router.put('/trips/:id', auth, async (req, res) => {
  const { id } = req.params;

  if (req.user.role !== 'admin')
    return res.status(403).json({ message: 'Forbidden' });

  if (!isValidObjectId(id))
    return res.status(400).json({ message: 'Invalid trip id' });

  try {
    const oldTrip = await Trip.findById(id).lean();

    const trip = await Trip.findByIdAndUpdate(
      id,
      req.body,
      { new: true }
    ).populate('driver').lean();

    if (!trip) return res.status(404).json({ message: 'Not found' });

    if (oldTrip?.driver) await recomputeDriverStats(oldTrip.driver);
    if (trip.driver?._id) await recomputeDriverStats(trip.driver._id);

    res.json({
      ...trip,
      id: trip._id,
      driverId: trip.driver?._id || null,
      driverName: trip.driver?.name || null
    });
  } catch (e) {
    res.status(500).json({ message: 'Server error' });
  }
});

// Delete trip (admin)
router.delete('/trips/:id', auth, async (req, res) => {
  const { id } = req.params;

  if (req.user.role !== 'admin')
    return res.status(403).json({ message: 'Forbidden' });

  if (!isValidObjectId(id))
    return res.status(400).json({ message: 'Invalid trip id' });

  try {
    const trip = await Trip.findById(id).lean();
    await Trip.findByIdAndDelete(id);

    if (trip?.driver) await recomputeDriverStats(trip.driver);

    res.status(204).end();
  } catch (e) {
    res.status(500).json({ message: 'Server error' });
  }
});

// Export trips CSV (admin)
router.get('/trips/export', auth, async (req, res) => {
  try {
    if (req.user.role !== 'admin')
      return res.status(403).json({ message: 'Forbidden' });

    const { driverId, date } = req.query;
    const q = {};

    if (isValidObjectId(driverId)) q.driver = driverId;
    if (date) q.date = new Date(String(date));

    const trips = await Trip.find(q).populate('driver').sort({ date: -1 }).lean();

    const header = [
      'Date','Driver','Vehicle','Trips','Earnings','Cash',
      'UberAmount','DriverAmount','Subscription','CNG',
      'CarRent','RoomRent','TripPenalty'
    ];

    const rows = trips.map(t => [
      new Date(t.date).toISOString().split('T')[0],
      t.driver?.name || '',
      t.driver?.vehicle || '',
      t.totalTrips,
      t.earnings,
      t.cash,
      t.uberAmount,
      t.driverAmount,
      t.subscription,
      t.cng,
      t.carRent,
      t.roomRent,
      t.tripPenalty
    ]);

    const csv = [header.join(','), ...rows.map(r => r.join(','))].join('\n');

    res.header('Content-Type', 'text/csv');
    res.attachment('trips.csv');
    res.send(csv);
  } catch (e) {
    res.status(500).json({ message: 'Server error' });
  }
});







export default router;
