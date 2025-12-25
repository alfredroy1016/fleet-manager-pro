import React, { useEffect, useState } from "react";
import { useAuth } from "../context/AuthContext";
import { useNavigate } from "react-router-dom";
import { getMyDriver, getTrips } from "../api/client";
import {
  Car,
  LogOut,
  AlertCircle,
  TrendingUp,
  IndianRupee
} from "lucide-react";

/* ---------------- TYPES ---------------- */

type Driver = {
  name: string;
  vehicle?: string;
  pending?: number;
};

type Trip = {
  _id: string;
  driverAmount?: number;
  subscription?: number;
  cng?: number;
  carRent?: number;
  roomRent?: number;
  tripPenalty?: number;
  uberAmount?: number;
};

/* ---------------- COMPONENT ---------------- */

const DriverDashboard: React.FC = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const [driver, setDriver] = useState<Driver | null>(null);
  const [trips, setTrips] = useState<Trip[]>([]);
  const [loading, setLoading] = useState(true);

  /* ---------------- AUTH + DATA LOAD ---------------- */

  useEffect(() => {
    if (!user || user.role !== "driver") {
      navigate("/");
      return;
    }

    const loadData = async () => {
      try {
        const d = await getMyDriver();
        const t = await getTrips(); // backend auto-filters driver

        setDriver(d);
        setTrips(t || []);
      } catch (err) {
        console.error("Failed to load driver dashboard", err);

        // fallback (safe)
        setDriver({
          name: user.name,
          vehicle: undefined,
          pending: 0
        });
        setTrips([]);
      } finally {
        setLoading(false);
      }
    };

    loadData();
  }, [user, navigate]);

  /* ---------------- LOADING ---------------- */

  if (!user || loading || !driver) {
    return (
      <div className="p-6 text-gray-600">
        Loading dashboard…
      </div>
    );
  }

  /* ---------------- STATS CALCULATION ---------------- */

  const stats = trips.reduce(
    (acc, t) => {
      const profit =
        Number(t.driverAmount || 0) -
        Number(t.subscription || 0) -
        Number(t.cng || 0) -
        Number(t.carRent || 0) -
        Number(t.roomRent || 0) -
        Number(t.tripPenalty || 0);

      acc.totalProfit += profit;
      acc.tripPenalty += Number(t.tripPenalty || 0);
      acc.uberDue += Number(t.uberAmount || 0);

      return acc;
    },
    {
      totalProfit: 0,
      tripPenalty: 0,
      uberDue: 0
    }
  );

  /* ---------------- UI ---------------- */

  return (
    <div className="min-h-screen bg-gray-50 p-6">
      {/* HEADER */}
      <div className="max-w-4xl mx-auto mb-6">
        <div className="bg-white rounded-2xl p-6 shadow-sm border">
          <h1 className="text-2xl font-bold text-gray-900">
            Welcome, {driver.name}
          </h1>

          <div className="flex items-center gap-2 text-gray-600 mt-1">
            <Car size={16} />
            <span>{driver.vehicle || "Vehicle not assigned"}</span>
          </div>
        </div>
      </div>

      {/* STATS */}
      <div className="max-w-4xl mx-auto grid grid-cols-1 md:grid-cols-2 gap-4">
        <StatCard
          title="Total Profit"
          value={`₹${stats.totalProfit}`}
          icon={TrendingUp}
          color={stats.totalProfit >= 0 ? "green" : "red"}
        />

        <StatCard
          title="Pending Amount"
          value={`₹${driver.pending || 0}`}
          icon={IndianRupee}
          color="orange"
        />

        <StatCard
          title="Trip Penalty"
          value={`₹${stats.tripPenalty}`}
          icon={AlertCircle}
          color="red"
        />

        <StatCard
          title="Uber Due (Admin will pay)"
          value={`₹${stats.uberDue}`}
          icon={IndianRupee}
          color="blue"
        />
      </div>

      {/* LOGOUT */}
      <div className="max-w-4xl mx-auto mt-8">
        <button
          onClick={() => {
            logout();
            navigate("/");
          }}
          className="w-full md:w-auto px-6 py-3 bg-red-500 hover:bg-red-600 text-white rounded-xl font-semibold transition"
        >
          <div className="flex items-center gap-2 justify-center">
            <LogOut size={18} />
            Logout
          </div>
        </button>
      </div>
    </div>
  );
};

/* ---------------- STAT CARD ---------------- */

const StatCard = ({
  title,
  value,
  icon: Icon,
  color
}: {
  title: string;
  value: string;
  icon: any;
  color: "green" | "red" | "orange" | "blue";
}) => {
  const colors: Record<string, string> = {
    green: "bg-green-100 text-green-700",
    red: "bg-red-100 text-red-700",
    orange: "bg-orange-100 text-orange-700",
    blue: "bg-blue-100 text-blue-700"
  };

  return (
    <div className="bg-white rounded-2xl p-5 shadow-sm border flex justify-between items-center">
      <div>
        <p className="text-sm text-gray-500">{title}</p>
        <p className="text-2xl font-bold mt-1">{value}</p>
      </div>

      <div className={`p-3 rounded-xl ${colors[color]}`}>
        <Icon size={24} />
      </div>
    </div>
  );
};



export default DriverDashboard;
