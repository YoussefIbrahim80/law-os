"use client";

import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Shield, Smartphone, Lock, Key, Monitor, CheckCircle, XCircle, Globe } from "lucide-react";

const sessions = [
  { device: "MacBook Pro", browser: "Chrome 125", ip: "185.23.45.67", location: "Dubai, UAE", lastActive: "Just now", current: true },
  { device: "iPhone 15 Pro", browser: "Safari Mobile", ip: "185.23.45.68", location: "Dubai, UAE", lastActive: "2 hours ago", current: false },
  { device: "Windows Desktop", browser: "Edge 124", ip: "185.23.45.70", location: "Abu Dhabi, UAE", lastActive: "Yesterday", current: false },
  { device: "iPad Pro", browser: "Safari", ip: "185.23.45.69", location: "Dubai, UAE", lastActive: "3 days ago", current: false },
  { device: "Android Phone", browser: "Chrome Mobile", ip: "94.56.78.90", location: "Sharjah, UAE", lastActive: "1 week ago", current: false },
];

const loginLog = [
  { user: "Ahmed Al Mansouri", date: "May 22, 10:15 AM", ip: "185.23.45.67", status: "Success", location: "Dubai" },
  { user: "Sarah Khalil", date: "May 22, 09:30 AM", ip: "185.23.45.70", status: "Success", location: "Abu Dhabi" },
  { user: "Unknown", date: "May 22, 03:45 AM", ip: "94.102.33.44", status: "Failed", location: "Unknown" },
  { user: "Omar Rashid", date: "May 21, 08:00 PM", ip: "185.23.45.68", status: "Success", location: "Dubai" },
  { user: "Unknown", date: "May 21, 11:20 PM", ip: "185.55.22.11", status: "Failed", location: "Unknown" },
  { user: "Fatima Al Hashimi", date: "May 21, 04:30 PM", ip: "185.23.45.67", status: "Success", location: "Dubai" },
  { user: "Khalid Bin Saeed", date: "May 21, 09:00 AM", ip: "185.23.45.67", status: "Success", location: "Dubai" },
  { user: "Unknown", date: "May 20, 02:15 AM", ip: "77.88.99.11", status: "Failed", location: "Unknown" },
  { user: "Layla Abbas", date: "May 20, 10:00 AM", ip: "185.23.45.70", status: "Success", location: "Abu Dhabi" },
  { user: "Youssef Waheed", date: "May 20, 08:45 AM", ip: "185.23.45.67", status: "Success", location: "Dubai" },
];

const backupCodes = ["A7K2-M9P4", "B3X8-N5Q1", "C6R2-T8W3", "D1Y7-V4Z9", "E9J5-H2L6", "F4S8-U1X3", "G8W2-K7M5", "H3P6-R9C1"];

export default function SecurityPage() {
  const [mfaEnabled, setMfaEnabled] = useState(true);
  const [mfaMethod, setMfaMethod] = useState("app");
  const [enforceAll, setEnforceAll] = useState(false);
  const [passLength, setPassLength] = useState(12);
  const [passExpiry, setPassExpiry] = useState("90");

  return (
    <div className="p-6 max-w-5xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-serif">Security & MFA</h1>
        <p className="text-gray-500 text-sm mt-1">Two-factor authentication, sessions, and security policies</p>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card><CardContent className="pt-4"><div className="flex items-center gap-2 text-xs text-gray-500 mb-1"><Shield className="w-3.5 h-3.5" />MFA Enabled</div><p className="text-xl font-semibold">8/15 users</p></CardContent></Card>
        <Card><CardContent className="pt-4"><div className="flex items-center gap-2 text-xs text-gray-500 mb-1"><Lock className="w-3.5 h-3.5" />Last Audit</div><p className="text-xl font-semibold">May 15</p></CardContent></Card>
        <Card><CardContent className="pt-4"><div className="flex items-center gap-2 text-xs text-gray-500 mb-1"><XCircle className="w-3.5 h-3.5" />Failed Logins</div><p className="text-xl font-semibold text-red-600">3</p><p className="text-[10px] text-gray-400">This week</p></CardContent></Card>
        <Card><CardContent className="pt-4"><div className="flex items-center gap-2 text-xs text-gray-500 mb-1"><Monitor className="w-3.5 h-3.5" />Active Sessions</div><p className="text-xl font-semibold">{sessions.length}</p></CardContent></Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader><CardTitle className="text-base">Two-Factor Authentication</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-sm">MFA Status</span>
              <button onClick={() => setMfaEnabled(!mfaEnabled)} className={`w-10 h-5 rounded-full transition-colors ${mfaEnabled ? "bg-green-500" : "bg-gray-300"} relative`}>
                <div className={`w-4 h-4 bg-white rounded-full absolute top-0.5 transition-all ${mfaEnabled ? "right-0.5" : "left-0.5"}`} />
              </button>
            </div>
            <div className="space-y-2">
              <p className="text-xs text-gray-500">Method</p>
              {[{ id: "app", label: "Authenticator App", icon: Smartphone }, { id: "sms", label: "SMS", icon: Globe }, { id: "email", label: "Email", icon: Lock }].map(m => (
                <button key={m.id} onClick={() => setMfaMethod(m.id)} className={`flex items-center gap-2 w-full p-2 rounded-md border text-sm ${mfaMethod === m.id ? "border-black bg-gray-50" : "border-gray-100"}`}>
                  <m.icon className="w-4 h-4 text-gray-400" />
                  {m.label}
                </button>
              ))}
            </div>
            <div className="flex items-center justify-between pt-2 border-t border-gray-100">
              <span className="text-sm">Enforce for all users</span>
              <button onClick={() => setEnforceAll(!enforceAll)} className={`w-10 h-5 rounded-full transition-colors ${enforceAll ? "bg-black" : "bg-gray-300"} relative`}>
                <div className={`w-4 h-4 bg-white rounded-full absolute top-0.5 transition-all ${enforceAll ? "right-0.5" : "left-0.5"}`} />
              </button>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="text-base">Backup Codes</CardTitle></CardHeader>
          <CardContent>
            <p className="text-xs text-gray-500 mb-3">Use these codes if you lose access to your authenticator</p>
            <div className="grid grid-cols-2 gap-2">
              {backupCodes.map(code => (
                <div key={code} className="font-mono text-sm bg-gray-50 border border-gray-100 rounded-md p-2 text-center">{code}</div>
              ))}
            </div>
            <Button size="sm" variant="outline" className="mt-3 w-full text-xs"><Key className="w-3 h-3 me-1" />Regenerate Codes</Button>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="text-base">Active Sessions</CardTitle>
            <Button size="sm" variant="outline" className="text-xs h-7 text-red-600 border-red-200 hover:bg-red-50">Revoke All Others</Button>
          </div>
        </CardHeader>
        <CardContent>
          <div className="space-y-2">
            {sessions.map((s, i) => (
              <div key={i} className="flex items-center justify-between p-2.5 border border-gray-50 rounded-md">
                <div className="flex items-center gap-3">
                  <Monitor className="w-4 h-4 text-gray-400" />
                  <div>
                    <p className="text-sm font-medium">{s.device} — {s.browser}</p>
                    <p className="text-[10px] text-gray-400">{s.ip} · {s.location}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-[11px] text-gray-400">{s.lastActive}</span>
                  {s.current ? <Badge className="bg-green-50 text-green-600 text-[9px]">Current</Badge> : <Button size="sm" variant="ghost" className="text-xs text-red-500 h-6">Revoke</Button>}
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="text-base">Login Audit Log</CardTitle></CardHeader>
        <CardContent>
          <table className="w-full text-sm">
            <thead><tr className="border-b text-left text-gray-500 text-xs"><th className="pb-2">User</th><th className="pb-2">Date</th><th className="pb-2">IP</th><th className="pb-2">Location</th><th className="pb-2">Status</th></tr></thead>
            <tbody>
              {loginLog.map((l, i) => (
                <tr key={i} className="border-b border-gray-50">
                  <td className="py-2 font-medium">{l.user}</td>
                  <td className="py-2 text-gray-500 text-xs">{l.date}</td>
                  <td className="py-2 font-mono text-xs text-gray-400">{l.ip}</td>
                  <td className="py-2 text-gray-500 text-xs">{l.location}</td>
                  <td className="py-2">{l.status === "Success" ? <CheckCircle className="w-3.5 h-3.5 text-green-500" /> : <XCircle className="w-3.5 h-3.5 text-red-500" />}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>

      <Card className="bg-green-50 border-green-200">
        <CardHeader><CardTitle className="text-sm text-green-800">Security Checklist</CardTitle></CardHeader>
        <CardContent className="grid grid-cols-2 md:grid-cols-3 gap-2 text-xs text-green-700">
          {["SSL/TLS Encryption", "Encryption at Rest (AES-256)", "Row-Level Security (RLS)", "Regular Backups", "SOC 2 Compliant Infra", "GDPR Compliant"].map(item => (
            <div key={item} className="flex items-center gap-1.5"><CheckCircle className="w-3 h-3" />{item}</div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
