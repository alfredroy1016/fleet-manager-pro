import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Plus, DollarSign, Users, Car, Eye, Trash2, X, AlertCircle, ArrowUpCircle, LogOut } from 'lucide-react';



import {
  getDrivers,
  getTrips,
  createTrip,
  createDriver,
  updateDriver, // ✅ ADD THIS
  deleteTrip as deleteTripApi,
  deleteDriver as deleteDriverApi,
  exportTripsUrl
} from '../api/client';

const AdminDashboard: React.FC = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [showModal, setShowModal] = useState<any>(null);
  const [filterDriver, setFilterDriver] = useState<string>('all');
  const [filterDate, setFilterDate] = useState<string>('');
  
  const DAILY_TARGET = 10;
  const PENALTY_PER_TRIP = 100;

  const [drivers, setDrivers] = useState<any[]>([]);
  const [trips, setTrips] = useState<any[]>([]);

  const loadData = async () => {
    try {
      const [drv, tps] = await Promise.all([getDrivers(), getTrips()]);
      setDrivers(drv || []);
      setTrips(tps || []);
    } catch (e) {
      console.error('Failed to load drivers/trips', e);
    }
  };

  React.useEffect(() => { loadData(); }, []);

  React.useEffect(() => {
    const handler = (ev: Event) => {
      try {
        const d = (ev as CustomEvent)?.detail;
        if (!d || d.type === 'all' || d.type === 'drivers' || d.type === 'trips') loadData();
      } catch (e) {
        loadData();
      }
    };
    window.addEventListener('fm:data-updated', handler as EventListener);
    return () => window.removeEventListener('fm:data-updated', handler as EventListener);
  }, []);
  const [formData, setFormData] = useState<any>({});

  const calculateTripPenalty = (actualTrips: number) => {
    if (actualTrips >= DAILY_TARGET) return 0;
    return (DAILY_TARGET - actualTrips) * PENALTY_PER_TRIP;
  };

  const calculateUberAndDriverAmount = (earnings: any, cash: any) => {
    const earningsNum = parseFloat(earnings) || 0;
    const cashNum = parseFloat(cash) || 0;
    
    if (cashNum > earningsNum) {
      return { uberAmount: cashNum - earningsNum, driverAmount: earningsNum };
    }
    return { uberAmount: 0, driverAmount: cashNum };
  };

  const calculateProfit = (trip: any) => {
    return trip.driverAmount - trip.subscription - trip.cng - trip.carRent - trip.roomRent - trip.tripPenalty ;
  };

  const getTotalPending = () => drivers.reduce((sum, driver) => sum + driver.pending, 0);
  const getTotalTripPending = () => drivers.reduce((sum, driver) => sum + driver.tripPending, 0);
  const getTotalUberReimbursement = () => drivers.reduce((sum, driver) => sum + driver.uberReimbursement, 0);

  const getFilteredTrips = () => {
    return trips.filter(trip => {
      const tripDriverId = String(trip.driverId || trip.driver || trip.driver?._id);
      const matchesDriver = filterDriver === 'all' || tripDriverId === String(filterDriver);
      const tripDate = new Date(trip.date).toISOString().split('T')[0];
      const matchesDate = !filterDate || tripDate === filterDate;
      return matchesDriver && matchesDate;
    });
  };

  const handleAddTrip = async () => {
    // Validate driver is selected
    if (!formData.driverId || formData.driverId === '') {
      alert('Please select a driver');
      return;
    }

    const actualTrips = parseInt(formData.totalTrips) || 0;
    const tripPenalty = calculateTripPenalty(actualTrips);
    const { uberAmount, driverAmount } = calculateUberAndDriverAmount(formData.earnings, formData.cash);

   const payload = {
  date: formData.date || new Date().toISOString(),
  driver: formData.driverId,   // ✅ MUST be `driver`
  totalTrips: actualTrips,
  earnings: Number(formData.earnings) || 0,
  subscription: Number(formData.subscription) || 150,
  cash: Number(formData.cash) || 0,
  cng: Number(formData.cng) || 0,
  carRent: Number(formData.carRent) || 500,
  roomRent: Number(formData.roomRent) || 100,
  tripPenalty,
  uberAmount,
  driverAmount
};


    try {
      const created = await createTrip(payload);
      // reload everything to reflect computed stats
      await loadData();
      setShowModal(null);
      setFormData({});
      window.dispatchEvent(new CustomEvent('fm:data-updated', { detail: { type: 'trips', driverId: created.driverId || created.driver._id } }));
      window.dispatchEvent(new CustomEvent('fm:toast', { detail: { message: 'Trip added — stats updated', type: 'success' } }));
    } catch (e) {
      console.error('Failed to create trip', e);
      alert('Failed to create trip');
    }
  };

  const handleAddDriver = async () => {
    try {
      const payload = { name: formData.name || '', mobile: formData.mobile || '', dl: formData.dl || '', vehicle: formData.vehicle || '' };
      const created = await createDriver(payload);
      await loadData();
      setShowModal(null);
      setFormData({});
      window.dispatchEvent(new CustomEvent('fm:data-updated', { detail: { type: 'drivers', driverId: created._id } }));
      window.dispatchEvent(new CustomEvent('fm:toast', { detail: { message: 'Driver created', type: 'success' } }));
    } catch (e) {
      console.error('Failed to create driver', e);
      alert('Failed to create driver (admin only)');
    }
  };

  const exportToCSV = () => {
    const params: any = {};
    if (filterDriver !== 'all') params.driverId = filterDriver;
    if (filterDate) params.date = filterDate;
    window.location.href = exportTripsUrl(params);
  };

  const markAsPaid = async (driverId: any) => {
    try {
      await updateDriver(String(driverId), { pending: 0 });
      await loadData();
      window.dispatchEvent(new CustomEvent('fm:data-updated', { detail: { type: 'drivers', driverId } }));
      window.dispatchEvent(new CustomEvent('fm:toast', { detail: { message: 'Driver regular cleared', type: 'success' } }));
    } catch (e) {
      console.error('Failed to mark as paid', e);
      alert('Failed to update driver');
    }
  };

  const markTripPendingAsPaid = async (driverId: any) => {
    try {
      await updateDriver(String(driverId), { tripPending: 0 });
      await loadData();
      window.dispatchEvent(new CustomEvent('fm:data-updated', { detail: { type: 'drivers', driverId } }));
      window.dispatchEvent(new CustomEvent('fm:toast', { detail: { message: 'Driver trip penalty cleared', type: 'success' } }));
    } catch (e) {
      console.error('Failed to mark trip pending as paid', e);
      alert('Failed to update driver');
    }
  };

  const markUberReimbursementPaid = async (driverId: any) => {
    try {
      await updateDriver(String(driverId), { uberReimbursement: 0 });
      await loadData();
      window.dispatchEvent(new CustomEvent('fm:data-updated', { detail: { type: 'drivers', driverId } }));
      window.dispatchEvent(new CustomEvent('fm:toast', { detail: { message: 'Driver Uber reimburse cleared', type: 'success' } }));
    } catch (e) {
      console.error('Failed to mark uber reimbursement paid', e);
      alert('Failed to update driver');
    }
  };

  const deleteTrip = async (tripId: any) => {
    if (!window.confirm('Are you sure you want to delete this trip?')) return;
    try {
      await deleteTripApi(tripId);
      await loadData();
      window.dispatchEvent(new CustomEvent('fm:data-updated', { detail: { type: 'trips' } }));
      window.dispatchEvent(new CustomEvent('fm:toast', { detail: { message: 'Trip deleted', type: 'info' } }));
    } catch (e) {
      console.error('Failed to delete trip', e);
      alert('Failed to delete trip');
    }
  };

  const deleteDriver = async (driverId: any) => {
    if (!window.confirm('Are you sure you want to delete this driver?')) return;
    try {
      await deleteDriverApi(driverId);
      await loadData();
      window.dispatchEvent(new CustomEvent('fm:data-updated', { detail: { type: 'drivers' } }));
      window.dispatchEvent(new CustomEvent('fm:toast', { detail: { message: 'Driver deleted', type: 'info' } }));
    } catch (e) {
      console.error('Failed to delete driver', e);
      alert('Failed to delete driver');
    }
  };

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  const StatCard: React.FC<{title: string; value: React.ReactNode; subtitle?: string; icon: any}> = ({ title, value, subtitle, icon: Icon }) => (
    <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100 hover:shadow-lg transition-all duration-300">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-sm font-medium text-gray-600 mb-1">{title}</p>
          <h3 className="text-3xl font-bold text-gray-900 mb-1">{value}</h3>
          <p className="text-xs text-gray-500">{subtitle}</p>
        </div>
        <div className="p-3 bg-gradient-to-br from-teal-50 to-teal-100 rounded-xl">
          <Icon className="w-6 h-6 text-teal-600" />
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100">
      <header className="bg-white border-b border-gray-200 sticky top-0 z-40 backdrop-blur-lg bg-opacity-90">
        <div className="max-w-7xl mx-auto px-6 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-gradient-to-br from-teal-500 to-teal-600 rounded-xl flex items-center justify-center">
                <Car className="w-6 h-6 text-white" />
              </div>
              <div>
                <h1 className="text-xl font-bold text-gray-900">Admin Dashboard</h1>
                <p className="text-xs text-gray-500">Welcome, {user?.name}</p>
              </div>
            </div>
            <div className="flex gap-3">
              <button 
                onClick={exportToCSV}
                className="px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-100 rounded-lg transition-colors"
              >
                Export CSV
              </button>
              <button 
                onClick={handleLogout}
                className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-gradient-to-r from-red-500 to-red-600 rounded-lg hover:shadow-lg transition-all"
              >
                <LogOut className="w-4 h-4" />
                Logout
              </button>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-6 py-6">
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
            <StatCard title="Total Drivers" value={drivers.length} subtitle="Active drivers" icon={Users} />
            <StatCard title="Regular Pending" value={'₹' + getTotalPending().toLocaleString()} subtitle="Daily profit deficit" icon={DollarSign} />
            <StatCard title="Trip Penalty" value={'₹' + getTotalTripPending().toLocaleString()} subtitle="Missed trip charges" icon={AlertCircle} />
            <StatCard title="Uber Reimbursement" value={'₹' + getTotalUberReimbursement().toLocaleString()} subtitle="To pay to drivers" icon={ArrowUpCircle} />
          </div>

          <div className="flex flex-wrap gap-3 items-center">
            <button onClick={() => setShowModal('addTrip')} className="flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-teal-500 to-teal-600 text-white rounded-xl font-medium hover:shadow-lg transition-all">
              <Plus className="w-5 h-5" />
              Add Daily Trip
            </button>
            <button onClick={() => setShowModal('addDriver')} className="flex items-center gap-2 px-6 py-3 bg-white text-gray-700 rounded-xl font-medium hover:shadow-md transition-all border border-gray-200">
              <Plus className="w-5 h-5" />
              Add Driver
            </button>
            
            <div className="flex gap-2 ml-auto">
              <select value={filterDriver} onChange={(e) => setFilterDriver(e.target.value)} className="px-4 py-2 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-teal-500 focus:border-transparent">
                <option value="all">All Drivers</option>
                {drivers.map(d => (<option key={d._id || d.id} value={d._id || d.id}>{d.name}</option>))}
              </select>
              <input type="date" value={filterDate} onChange={(e) => setFilterDate(e.target.value)} className="px-4 py-2 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-teal-500 focus:border-transparent" />
              {(filterDriver !== 'all' || filterDate) && (
                <button onClick={() => { setFilterDriver('all'); setFilterDate(''); }} className="px-4 py-2 text-sm text-gray-600 hover:bg-gray-100 rounded-lg transition-colors">
                  Clear
                </button>
              )}
            </div>
          </div>

          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
            <div className="px-6 py-4 border-b border-gray-100">
              <h2 className="text-lg font-bold text-gray-900">Recent Daily Entries</h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Date</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Driver</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Trips</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Earnings/Cash</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Uber</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Profit</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {getFilteredTrips().map(trip => {
                    const driver = drivers.find(d => String(d._id || d.id) === String(trip.driverId));
                    const profit = calculateProfit(trip);
                    const shortfall = Math.max(0, DAILY_TARGET - trip.totalTrips);
                    return (
                      <tr key={trip.id} className="hover:bg-gray-50 transition-colors">
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">{trip.date}</td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">{driver?.name}</td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm">
                          <div className="flex items-center gap-2">
                            <span className={trip.totalTrips >= DAILY_TARGET ? 'font-semibold text-green-600' : 'font-semibold text-red-600'}>
                              {trip.totalTrips}/{DAILY_TARGET}
                            </span>
                            {shortfall > 0 && (<span className="text-xs bg-red-100 text-red-700 px-2 py-1 rounded-full">-{shortfall}</span>)}
                          </div>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm">
                          <div>
                            <span className="font-semibold text-gray-900">₹{trip.earnings}</span>
                            <span className="text-gray-500"> / </span>
                            <span className={trip.cash > trip.earnings ? 'font-semibold text-blue-600' : 'font-semibold text-gray-700'}>₹{trip.cash}</span>
                          </div>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          {trip.uberAmount > 0 ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
                              <ArrowUpCircle className="w-3 h-3" />₹{trip.uberAmount}
                            </span>
                          ) : (<span className="text-xs text-gray-400">-</span>)}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <span className={'inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium ' + (profit >= 0 ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800')}>
                            ₹{profit}
                          </span>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm">
                          <div className="flex gap-2">
                            <button onClick={() => setShowModal({type: 'viewTrip', trip})} className="text-teal-600 hover:text-teal-800 transition-colors">
                              <Eye className="w-4 h-4" />
                            </button>
                            <button onClick={() => deleteTrip(trip.id)} className="text-red-600 hover:text-red-800 transition-colors">
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
            <div className="px-6 py-4 border-b border-gray-100">
              <h2 className="text-lg font-bold text-gray-900">Drivers Overview</h2>
            </div>
            <div className="p-6">
              <div className="grid gap-4">
                {drivers.map(driver => (
                  <div key={driver._id || driver.id} className="flex items-center justify-between p-4 rounded-xl border border-gray-100 hover:shadow-md transition-all">
                    <div className="flex items-center gap-4">
                      <div className="w-12 h-12 bg-gradient-to-br from-teal-100 to-teal-200 rounded-full flex items-center justify-center">
                        <span className="text-lg font-bold text-teal-700">{driver.name[0]}</span>
                      </div>
                      <div>
                        <h3 className="font-semibold text-gray-900">{driver.name}</h3>
                        <p className="text-sm text-gray-500">{driver.vehicle}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-4">
                      <div className="text-center">
                        <p className="text-xs text-gray-500 mb-1">Regular</p>
                        <p className={driver.pending > 0 ? 'text-lg font-bold text-orange-600' : 'text-lg font-bold text-green-600'}>₹{driver.pending}</p>
                        {driver.pending > 0 && (
                          <button onClick={() => markAsPaid(driver.id)} className="mt-1 px-2 py-1 bg-orange-100 text-orange-700 text-xs font-medium rounded hover:bg-orange-200 transition-colors">Clear</button>
                        )}
                      </div>
                      <div className="text-center">
                        <p className="text-xs text-gray-500 mb-1">Trip Penalty</p>
                        <p className={driver.tripPending > 0 ? 'text-lg font-bold text-red-600' : 'text-lg font-bold text-green-600'}>₹{driver.tripPending}</p>
                        {driver.tripPending > 0 && (
                          <button onClick={() => markTripPendingAsPaid(driver.id)} className="mt-1 px-2 py-1 bg-red-100 text-red-700 text-xs font-medium rounded hover:bg-red-200 transition-colors">Clear</button>
                        )}
                      </div>
                      <div className="text-center">
                        <p className="text-xs text-gray-500 mb-1">Uber Reimburse</p>
                        <p className={driver.uberReimbursement > 0 ? 'text-lg font-bold text-blue-600' : 'text-lg font-bold text-green-600'}>₹{driver.uberReimbursement}</p>
                        {driver.uberReimbursement > 0 && (
                          <button onClick={() => markUberReimbursementPaid(driver.id)} className="mt-1 px-2 py-1 bg-blue-100 text-blue-700 text-xs font-medium rounded hover:bg-blue-200 transition-colors">Pay</button>
                        )}
                      </div>
                      <button onClick={() => deleteDriver(driver._id || driver.id)} className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* Modals - Add Trip */}
      {showModal === 'addTrip' && (
        <div className="fixed inset-0 bg-black bg-opacity-50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full max-h-screen overflow-y-auto">
            <div className="sticky top-0 bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between rounded-t-2xl">
              <h3 className="text-xl font-bold text-gray-900">Add Daily Trip</h3>
              <button onClick={() => setShowModal(null)} className="text-gray-400 hover:text-gray-600">
                <X className="w-6 h-6" />
              </button>
            </div>
            <div className="p-6 space-y-4">
              <div className="bg-teal-50 border border-teal-200 rounded-lg p-4">
                <p className="text-sm font-medium text-teal-900">📊 Daily Target: {DAILY_TARGET} trips | Penalty: ₹{PENALTY_PER_TRIP}/trip</p>
              </div>
              
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Date</label>
                  <input type="date" className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-teal-500 focus:border-transparent" onChange={(e) => setFormData({...formData, date: e.target.value})} defaultValue={new Date().toISOString().split('T')[0]} />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Driver</label>
                  <select className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-teal-500 focus:border-transparent" onChange={(e) => setFormData({...formData, driverId: e.target.value})}>
                    <option value="">Select a driver</option>
                    {drivers.map(d => (<option key={d._id || d.id} value={d._id || d.id}>{d.name}</option>))}
                  </select>
                </div>
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Total Trips Completed *</label>
                <input type="number" className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-teal-500" placeholder="Enter number of trips" onChange={(e) => setFormData({...formData, totalTrips: e.target.value})} />
                {formData.totalTrips && parseInt(formData.totalTrips) < DAILY_TARGET && (
                  <p className="mt-1 text-sm text-red-600">⚠️ Penalty: ₹{calculateTripPenalty(parseInt(formData.totalTrips))} ({DAILY_TARGET - parseInt(formData.totalTrips)} trips short)</p>
                )}
                {formData.totalTrips && parseInt(formData.totalTrips) >= DAILY_TARGET && (
                  <p className="mt-1 text-sm text-green-600">✓ Target achieved! No penalty</p>
                )}
              </div>
              
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Total Earnings</label>
                  <input type="number" className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-teal-500" placeholder="0" onChange={(e) => setFormData({...formData, earnings: e.target.value})} />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Cash Collected</label>
                  <input type="number" className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-teal-500" placeholder="0" onChange={(e) => setFormData({...formData, cash: e.target.value})} />
                  {formData.earnings && formData.cash && parseFloat(formData.cash) > parseFloat(formData.earnings) && (
                    <p className="mt-1 text-sm text-blue-600">💰 Uber: ₹{parseFloat(formData.cash) - parseFloat(formData.earnings)} (Reimburse)</p>
                  )}
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Subscription</label>
                  <input type="number" className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-teal-500" defaultValue="150" onChange={(e) => setFormData({...formData, subscription: e.target.value})} />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">CNG Cost</label>
                  <input type="number" className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-teal-500" placeholder="0" onChange={(e) => setFormData({...formData, cng: e.target.value})} />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Car Rent</label>
                  <input type="number" className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-teal-500" defaultValue="500" onChange={(e) => setFormData({...formData, carRent: e.target.value})} />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Room Rent</label>
                  <input type="number" className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-teal-500" defaultValue="100" onChange={(e) => setFormData({...formData, roomRent: e.target.value})} />
                </div>
              </div>

              <div className="flex gap-3 pt-4">
                <button onClick={handleAddTrip} className="flex-1 px-6 py-3 bg-gradient-to-r from-teal-500 to-teal-600 text-white rounded-lg font-medium hover:shadow-lg transition-all">Add Trip</button>
                <button onClick={() => setShowModal(null)} className="flex-1 px-6 py-3 bg-white text-gray-700 rounded-lg border border-gray-200">Cancel</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modals - Add Driver */}
      {showModal === 'addDriver' && (
        <div className="fixed inset-0 bg-black bg-opacity-50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-xl w-full">
            <div className="sticky top-0 bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between rounded-t-2xl">
              <h3 className="text-xl font-bold text-gray-900">Add Driver</h3>
              <button onClick={() => setShowModal(null)} className="text-gray-400 hover:text-gray-600">
                <X className="w-6 h-6" />
              </button>
            </div>
            <div className="p-6 space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Name</label>
                  <input type="text" className="w-full px-4 py-2 border border-gray-300 rounded-lg" onChange={(e) => setFormData({...formData, name: e.target.value})} />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Mobile</label>
                  <input type="text" className="w-full px-4 py-2 border border-gray-300 rounded-lg" onChange={(e) => setFormData({...formData, mobile: e.target.value})} />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Driving License</label>
                  <input type="text" className="w-full px-4 py-2 border border-gray-300 rounded-lg" onChange={(e) => setFormData({...formData, dl: e.target.value})} />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Vehicle</label>
                  <input type="text" className="w-full px-4 py-2 border border-gray-300 rounded-lg" onChange={(e) => setFormData({...formData, vehicle: e.target.value})} />
                </div>
              </div>
              <div className="flex gap-3 pt-2">
                <button onClick={handleAddDriver} className="flex-1 px-6 py-3 bg-gradient-to-r from-teal-500 to-teal-600 text-white rounded-lg font-medium hover:shadow-lg transition-all">Add Driver</button>
                <button onClick={() => setShowModal(null)} className="flex-1 px-6 py-3 bg-white text-gray-700 rounded-lg border border-gray-200">Cancel</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal - View Trip */}
      {showModal && showModal.type === 'viewTrip' && (
        <div className="fixed inset-0 bg-black bg-opacity-50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full">
            <div className="sticky top-0 bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between rounded-t-2xl">
              <h3 className="text-xl font-bold text-gray-900">Trip Details</h3>
              <button onClick={() => setShowModal(null)} className="text-gray-400 hover:text-gray-600">
                <X className="w-6 h-6" />
              </button>
            </div>
            <div className="p-6 space-y-3">
              {showModal.trip && (
                <div>
                  <p className="text-sm text-gray-500">Date: <span className="font-medium text-gray-900">{showModal.trip.date}</span></p>
                  <p className="text-sm text-gray-500">Driver: <span className="font-medium text-gray-900">{drivers.find(d => String(d._id || d.id) === String(showModal.trip.driverId))?.name}</span></p>
                  <p className="text-sm text-gray-500">Trips: <span className="font-medium text-gray-900">{showModal.trip.totalTrips}</span></p>
                  <p className="text-sm text-gray-500">Earnings: <span className="font-medium text-gray-900">₹{showModal.trip.earnings}</span></p>
                  <p className="text-sm text-gray-500">Cash: <span className="font-medium text-gray-900">₹{showModal.trip.cash}</span></p>
                  <p className="text-sm text-gray-500">Uber Amount: <span className="font-medium text-gray-900">₹{showModal.trip.uberAmount}</span></p>
                  <p className="text-sm text-gray-500">Subscription: <span className="font-medium text-gray-900">₹{showModal.trip.subscription}</span></p>
                  <p className="text-sm text-gray-500">CNG: <span className="font-medium text-gray-900">₹{showModal.trip.cng}</span></p>
                  <p className="text-sm text-gray-500">Car Rent: <span className="font-medium text-gray-900">₹{showModal.trip.carRent}</span></p>
                  <p className="text-sm text-gray-500">Room Rent: <span className="font-medium text-gray-900">₹{showModal.trip.roomRent}</span></p>
                  <p className="text-sm text-gray-500">Trip Penalty: <span className="font-medium text-gray-900">₹{showModal.trip.tripPenalty}</span></p>
                  <p className="text-sm text-gray-500">Driver Amount: <span className="font-medium text-gray-900">₹{showModal.trip.driverAmount}</span></p>
                  <p className="text-sm text-gray-500">Profit: <span className="font-medium text-gray-900">₹{calculateProfit(showModal.trip)}</span></p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminDashboard;
