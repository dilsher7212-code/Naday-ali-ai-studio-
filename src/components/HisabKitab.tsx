import React, { useEffect, useMemo, useState } from 'react';
import {
  Calculator,
  Plus,
  Users,
  BarChart3,
  Trash2,
  Printer,
  Download,
  Edit3,
  Search,
  Check,
  AlertCircle,
} from 'lucide-react';
import { collection, onSnapshot, query, where } from 'firebase/firestore';
import { KhataCustomer, KhataEntry, useStudio } from '../context/StudioContext';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { translations } from '../lib/i18n';

const EXPENSE_CATEGORIES = ['Rent', 'Bijli', 'Saman', 'Salary', 'Transport', 'Maintenance', 'Other'];
const PAYMENT_METHODS = ['Cash', 'JazzCash', 'Easypaisa', 'Bank', 'Credit'] as const;

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

function fmtRs(val: number): string {
  return `Rs. ${Math.round(val).toLocaleString('en-PK')}`;
}

export const HisabKitab: React.FC = () => {
  const {
    user,
    profile,
    transactions,
    customers,
    updateProfileSettings,
    addTransaction,
    deleteTransaction,
    addCustomer,
    addKhataEntry,
    updateKhataEntry,
    deleteKhataEntry,
  } = useStudio();
  const t = translations[profile.language];

  const [subTab, setSubTab] = useState<'ledger' | 'khata' | 'reports'>('ledger');
  const [reportType, setReportType] = useState<
    'daily' | 'weekly' | 'monthly' | 'customer' | 'credit' | 'expense' | 'pnl'
  >('daily');

  // Opening cash edit
  const [editingOpening, setEditingOpening] = useState(false);
  const [openingInput, setOpeningInput] = useState(String(profile.openingCash || 0));

  // Add Earning / Expense Modal
  const [txModal, setTxModal] = useState<'earning' | 'expense' | null>(null);
  const [txDate, setTxDate] = useState(todayIso());
  const [txDesc, setTxDesc] = useState('');
  const [txAmount, setTxAmount] = useState('');
  const [txMethod, setTxMethod] = useState<(typeof PAYMENT_METHODS)[number]>('Cash');
  const [txCategory, setTxCategory] = useState('Sales');
  const [txError, setTxError] = useState<string | null>(null);

  // Khata state
  const [customerSearch, setCustomerSearch] = useState('');
  const [addCustOpen, setAddCustOpen] = useState(false);
  const [newCustName, setNewCustName] = useState('');
  const [newCustPhone, setNewCustPhone] = useState('');
  const [newCustPrev, setNewCustPrev] = useState('0');
  const [selectedCustomer, setSelectedCustomer] = useState<KhataCustomer | null>(null);
  const [khataEntries, setKhataEntries] = useState<KhataEntry[]>([]);

  // Khata Entry Form
  const [entryModal, setEntryModal] = useState<'purchase' | 'payment' | 'edit' | null>(null);
  const [editingEntryId, setEditingEntryId] = useState<string | null>(null);
  const [itemDesc, setItemDesc] = useState('');
  const [totalBill, setTotalBill] = useState('');
  const [amountPaid, setAmountPaid] = useState('');
  const [entryDate, setEntryDate] = useState(todayIso());
  const [confirmDeleteEntryId, setConfirmDeleteEntryId] = useState<string | null>(null);

  useEffect(() => {
    setOpeningInput(String(profile.openingCash || 0));
  }, [profile.openingCash]);

  // Listen to selected customer's Khata entries
  useEffect(() => {
    if (!user || !user.emailVerified || !selectedCustomer) {
      setKhataEntries([]);
      return;
    }
    const uid = user.uid;
    const path = `users/${uid}/customers/${selectedCustomer.id}/entries`;
    const q = query(
      collection(db, 'users', uid, 'customers', selectedCustomer.id, 'entries'),
      where('userId', '==', uid)
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<KhataEntry, 'id'>) }));
        list.sort((a, b) => {
          const ta = (a.createdAt as { toMillis?: () => number } | undefined)?.toMillis?.() ?? 0;
          const tb = (b.createdAt as { toMillis?: () => number } | undefined)?.toMillis?.() ?? 0;
          return tb - ta;
        });
        setKhataEntries(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, path)
    );
    return () => unsub();
  }, [user, selectedCustomer]);

  // Sync selected customer updated balance
  const liveCustomer = useMemo(
    () => customers.find((c) => c.id === selectedCustomer?.id) || selectedCustomer,
    [customers, selectedCustomer]
  );

  // Accurate Accounting Calculations
  const metrics = useMemo(() => {
    const today = todayIso();
    const monthPrefix = today.slice(0, 7);

    let todayEarning = 0;
    let todayExpenses = 0;
    let cashIncome = 0;
    let cashExpenses = 0;
    let monthlyIncome = 0;
    let monthlyExpenses = 0;
    let suppliersPayable = 0;
    let unlinkedCreditSales = 0;

    for (const tx of transactions) {
      const amt = Number(tx.amount) || 0;
      if (tx.type === 'earning') {
        if (tx.date === today) todayEarning += amt;
        if (tx.date.startsWith(monthPrefix)) monthlyIncome += amt;
        // CRITICAL: Credit sales must NOT count into Cash Income
        if (tx.paymentMethod === 'Cash') {
          cashIncome += amt;
        } else if (tx.paymentMethod === 'Credit') {
          unlinkedCreditSales += amt;
        }
      } else {
        if (tx.date === today) todayExpenses += amt;
        if (tx.date.startsWith(monthPrefix)) monthlyExpenses += amt;
        if (tx.paymentMethod === 'Cash') {
          cashExpenses += amt;
        } else if (tx.paymentMethod === 'Credit') {
          suppliersPayable += amt;
        }
      }
    }

    const khataTotalPaidCash = customers.reduce((sum, c) => sum + (Number(c.totalPaid) || 0), 0);
    const customerCreditTotal = customers.reduce((sum, c) => sum + Math.max(0, Number(c.remainingBalance) || 0), 0);

    // Remaining Cash = Opening Cash + Cash Income - Cash Expenses
    const remainingCash = (Number(profile.openingCash) || 0) + cashIncome + khataTotalPaidCash - cashExpenses;
    const dailyPnl = todayEarning - todayExpenses;

    return {
      todayEarning,
      todayExpenses,
      remainingCash,
      customerCredit: customerCreditTotal + unlinkedCreditSales,
      suppliersPayable,
      dailyPnl,
      monthlyIncome,
      monthlyExpenses,
    };
  }, [transactions, customers, profile.openingCash]);

  const handleSaveTx = async () => {
    const amt = Number(txAmount);
    if (!txDesc.trim() || isNaN(amt) || amt <= 0) {
      setTxError('Please enter a valid description and positive amount.');
      return;
    }
    setTxError(null);
    try {
      await addTransaction({
        type: txModal === 'expense' ? 'expense' : 'earning',
        date: txDate,
        description: txDesc.trim(),
        amount: amt,
        paymentMethod: txMethod,
        category: txModal === 'expense' ? txCategory : 'Sales',
      });
      setTxModal(null);
      setTxDesc('');
      setTxAmount('');
    } catch (e) {
      setTxError(e instanceof Error ? e.message : 'Failed to save transaction.');
    }
  };

  const handleCreateCustomer = async () => {
    if (!newCustName.trim()) return;
    try {
      const id = await addCustomer(newCustName.trim(), newCustPhone.trim(), Number(newCustPrev) || 0);
      setAddCustOpen(false);
      setNewCustName('');
      setNewCustPhone('');
      setNewCustPrev('0');
      const created = customers.find((c) => c.id === id);
      if (created) setSelectedCustomer(created);
    } catch (e) {
      setTxError(e instanceof Error ? e.message : 'Could not add customer.');
    }
  };

  const handleSaveKhataEntry = async () => {
    if (!liveCustomer || !itemDesc.trim()) return;
    const bill = entryModal === 'payment' ? 0 : Math.max(0, Number(totalBill) || 0);
    const paid = Math.max(0, Number(amountPaid) || 0);
    if (entryModal === 'edit' && editingEntryId) {
      await updateKhataEntry(liveCustomer.id, editingEntryId, {
        entryType: bill > 0 ? 'purchase' : 'payment',
        itemDescription: itemDesc.trim(),
        totalBill: bill,
        amountPaid: paid,
        date: entryDate,
      });
    } else {
      await addKhataEntry(liveCustomer.id, {
        entryType: entryModal === 'payment' ? 'payment' : 'purchase',
        itemDescription: itemDesc.trim(),
        totalBill: bill,
        amountPaid: paid,
        date: entryDate,
      });
    }
    setEntryModal(null);
    setEditingEntryId(null);
    setItemDesc('');
    setTotalBill('');
    setAmountPaid('');
  };

  const handleDownloadStatement = () => {
    if (!liveCustomer) return;
    const lines = [
      `ALI AI STUDIO - HISAB KITAB CUSTOMER STATEMENT`,
      `Customer: ${liveCustomer.name} (${liveCustomer.phone || 'N/A'})`,
      `Previous Balance: ${fmtRs(liveCustomer.previousBalance)}`,
      `Total Billed: ${fmtRs(liveCustomer.totalBilled)}`,
      `Total Paid: ${fmtRs(liveCustomer.totalPaid)}`,
      `Remaining Balance (Udhaar): ${fmtRs(liveCustomer.remainingBalance)}`,
      `\n--- LEDGER ENTRIES ---`,
      ...khataEntries.map(
        (e) =>
          `${e.date} | ${e.entryType.toUpperCase()} | ${e.itemDescription} | Bill: ${fmtRs(e.totalBill)} | Paid: ${fmtRs(e.amountPaid)}`
      ),
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `khata-${liveCustomer.name.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const filteredCustomers = useMemo(() => {
    const q = customerSearch.trim().toLowerCase();
    if (!q) return customers;
    return customers.filter(
      (c) => c.name.toLowerCase().includes(q) || (c.phone || '').toLowerCase().includes(q)
    );
  }, [customers, customerSearch]);

  const weeklyFiltered = useMemo(() => {
    const now = Date.now();
    return transactions.filter((tx) => {
      const diffDays = (now - new Date(tx.date).getTime()) / (1000 * 60 * 60 * 24);
      return diffDays <= 7;
    });
  }, [transactions]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 no-print">
        <div>
          <h2 className="text-2xl sm:text-3xl font-bold font-display text-white flex items-center gap-2.5">
            <Calculator className="w-7 h-7 text-emerald-400" />
            {t.hisabKitab}
          </h2>
          <p className="text-sm text-slate-400 mt-1">
            Accurate cash-vs-credit shop accounting, customer Khata ledger, and financial statements.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={() => {
              setTxModal('earning');
              setTxMethod('Cash');
              setTxDate(todayIso());
              setTxError(null);
            }}
            className="glow-btn-gold px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            {t.addEarning}
          </button>
          <button
            onClick={() => {
              setTxModal('expense');
              setTxMethod('Cash');
              setTxCategory('Saman');
              setTxDate(todayIso());
              setTxError(null);
            }}
            className="px-4 py-2.5 rounded-xl bg-red-500/20 hover:bg-red-500/30 border border-red-400/40 text-red-200 text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            {t.addExpense}
          </button>
        </div>
      </div>

      {txError && (
        <div className="rounded-xl bg-red-500/15 border border-red-400/40 p-3.5 text-sm text-red-200 flex items-center gap-2 no-print">
          <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
          <span>{txError}</span>
        </div>
      )}

      {/* 8 KPI Metrics Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 no-print">
        <div className="glass-panel rounded-2xl p-4 space-y-1">
          <span className="text-xs text-slate-400">{t.todayEarning}</span>
          <p className="text-xl sm:text-2xl font-bold font-mono-nums text-emerald-400">
            {fmtRs(metrics.todayEarning)}
          </p>
        </div>
        <div className="glass-panel rounded-2xl p-4 space-y-1">
          <span className="text-xs text-slate-400">{t.todayExpenses}</span>
          <p className="text-xl sm:text-2xl font-bold font-mono-nums text-red-400">
            {fmtRs(metrics.todayExpenses)}
          </p>
        </div>
        <div className="glass-panel rounded-2xl p-4 space-y-1">
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-400">{t.remainingCash}</span>
            <button
              onClick={() => setEditingOpening((v) => !v)}
              className="text-[11px] text-amber-300 hover:underline cursor-pointer"
            >
              Opening: {fmtRs(profile.openingCash)}
            </button>
          </div>
          <p className="text-xl sm:text-2xl font-bold font-mono-nums text-amber-300">
            {fmtRs(metrics.remainingCash)}
          </p>
          {editingOpening && (
            <div className="flex items-center gap-1.5 pt-1">
              <input
                type="number"
                value={openingInput}
                onChange={(e) => setOpeningInput(e.target.value)}
                className="w-full rounded-lg bg-black/60 border border-white/15 px-2 py-1 text-xs text-white font-mono-nums"
              />
              <button
                onClick={async () => {
                  await updateProfileSettings({ openingCash: Math.max(0, Number(openingInput) || 0) });
                  setEditingOpening(false);
                }}
                className="p-1.5 rounded-lg bg-emerald-500 text-black cursor-pointer"
              >
                <Check className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>
        <div className="glass-panel rounded-2xl p-4 space-y-1">
          <span className="text-xs text-slate-400">{t.customerCredit}</span>
          <p className="text-xl sm:text-2xl font-bold font-mono-nums text-sky-300">
            {fmtRs(metrics.customerCredit)}
          </p>
        </div>
        <div className="glass-panel rounded-2xl p-4 space-y-1">
          <span className="text-xs text-slate-400">Suppliers Payable</span>
          <p className="text-xl font-bold font-mono-nums text-orange-300">
            {fmtRs(metrics.suppliersPayable)}
          </p>
        </div>
        <div className="glass-panel rounded-2xl p-4 space-y-1">
          <span className="text-xs text-slate-400">{t.dailyProfitLoss}</span>
          <p
            className={`text-xl font-bold font-mono-nums ${
              metrics.dailyPnl >= 0 ? 'text-emerald-400' : 'text-red-400'
            }`}
          >
            {metrics.dailyPnl >= 0 ? '+' : ''}
            {fmtRs(metrics.dailyPnl)}
          </p>
        </div>
        <div className="glass-panel rounded-2xl p-4 space-y-1">
          <span className="text-xs text-slate-400">{t.monthlyIncome}</span>
          <p className="text-xl font-bold font-mono-nums text-white">
            {fmtRs(metrics.monthlyIncome)}
          </p>
        </div>
        <div className="glass-panel rounded-2xl p-4 space-y-1">
          <span className="text-xs text-slate-400">{t.monthlyExpenses}</span>
          <p className="text-xl font-bold font-mono-nums text-slate-300">
            {fmtRs(metrics.monthlyExpenses)}
          </p>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex flex-wrap gap-2 bg-black/50 p-1.5 rounded-2xl border border-white/10 w-fit no-print">
        <button
          onClick={() => setSubTab('ledger')}
          className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold cursor-pointer ${
            subTab === 'ledger' ? 'bg-amber-400 text-black' : 'text-slate-300 hover:text-white'
          }`}
        >
          Daily Ledger ({transactions.length})
        </button>
        <button
          onClick={() => setSubTab('khata')}
          className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
            subTab === 'khata' ? 'bg-blue-600 text-white' : 'text-slate-300 hover:text-white'
          }`}
        >
          <Users className="w-4 h-4" />
          {t.khata} ({customers.length})
        </button>
        <button
          onClick={() => setSubTab('reports')}
          className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
            subTab === 'reports' ? 'bg-purple-600 text-white' : 'text-slate-300 hover:text-white'
          }`}
        >
          <BarChart3 className="w-4 h-4" />
          {t.reports}
        </button>
      </div>

      {/* TAB 1: DAILY LEDGER */}
      {subTab === 'ledger' && (
        <div className="glass-panel rounded-2xl overflow-hidden">
          {transactions.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-400">
              No transactions logged yet. Use Add Earning or Add Expense above.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-black/50 text-xs uppercase text-slate-400 border-b border-white/10">
                  <tr>
                    <th className="px-4 py-3">Date</th>
                    <th className="px-4 py-3">Type</th>
                    <th className="px-4 py-3">Description</th>
                    <th className="px-4 py-3">Method / Category</th>
                    <th className="px-4 py-3 text-right">Amount</th>
                    <th className="px-4 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {transactions.map((tx) => (
                    <tr key={tx.id} className="hover:bg-white/5">
                      <td className="px-4 py-3 font-mono-nums text-xs text-slate-300">{tx.date}</td>
                      <td className="px-4 py-3 text-xs font-semibold">
                        <span className={tx.type === 'earning' ? 'text-emerald-400' : 'text-red-400'}>
                          {tx.type === 'earning' ? 'Earning' : 'Expense'}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-slate-100">{tx.description}</td>
                      <td className="px-4 py-3 text-xs text-slate-400">
                        {tx.paymentMethod} · {tx.category}
                      </td>
                      <td
                        className={`px-4 py-3 text-right font-mono-nums font-bold ${
                          tx.type === 'earning' ? 'text-emerald-400' : 'text-red-400'
                        }`}
                      >
                        {fmtRs(tx.amount)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          onClick={() => deleteTransaction(tx.id)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-red-400 hover:bg-red-500/15 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: KHATA CUSTOMER ACCOUNTS */}
      {subTab === 'khata' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Customer List */}
          <div className="lg:col-span-4 glass-panel rounded-2xl p-5 space-y-4 no-print">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-base font-bold text-white">Khata Customers</h3>
              <button
                onClick={() => setAddCustOpen(true)}
                className="glow-btn-gold px-3 py-1.5 rounded-xl text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                ADD NAME
              </button>
            </div>

            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={customerSearch}
                onChange={(e) => setCustomerSearch(e.target.value)}
                placeholder="Search customer name..."
                className="w-full rounded-xl bg-black/50 border border-white/10 pl-9 pr-3 py-2 text-xs text-white focus:outline-none"
              />
            </div>

            <div className="space-y-2 max-h-[420px] overflow-y-auto">
              {filteredCustomers.map((c) => (
                <button
                  key={c.id}
                  onClick={() => setSelectedCustomer(c)}
                  className={`w-full text-left rounded-xl p-3 border transition-all cursor-pointer flex items-center justify-between ${
                    liveCustomer?.id === c.id
                      ? 'bg-blue-600/20 border-blue-400/60'
                      : 'bg-black/40 border-white/10 hover:bg-white/5'
                  }`}
                >
                  <div>
                    <p className="text-sm font-semibold text-white">{c.name}</p>
                    <p className="text-[11px] text-slate-400">{c.phone || 'No phone'}</p>
                  </div>
                  <div className="text-right">
                    <span className="text-[11px] text-slate-400 block">Remaining</span>
                    <span className="text-xs font-bold font-mono-nums text-amber-300">
                      {fmtRs(c.remainingBalance)}
                    </span>
                  </div>
                </button>
              ))}
              {filteredCustomers.length === 0 && (
                <p className="text-xs text-slate-400 text-center py-6">
                  No customers found. Click ADD NAME to open a Khata account.
                </p>
              )}
            </div>
          </div>

          {/* Selected Customer Detail */}
          <div className="lg:col-span-8 glass-panel rounded-2xl p-5 sm:p-6 space-y-5">
            {liveCustomer ? (
              <>
                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-white/10 pb-4">
                  <div>
                    <h3 className="text-xl font-bold text-white">{liveCustomer.name}</h3>
                    <p className="text-xs text-slate-400">
                      Phone: {liveCustomer.phone || 'N/A'} · Previous Balance: {fmtRs(liveCustomer.previousBalance)}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2 no-print">
                    <button
                      onClick={() => {
                        setEntryModal('purchase');
                        setItemDesc('');
                        setTotalBill('');
                        setAmountPaid('0');
                        setEntryDate(todayIso());
                      }}
                      className="glow-btn-gold px-3.5 py-2 rounded-xl text-xs font-bold cursor-pointer"
                    >
                      + Add Purchase / Item
                    </button>
                    <button
                      onClick={() => {
                        setEntryModal('payment');
                        setItemDesc('Cash Payment Received');
                        setTotalBill('0');
                        setAmountPaid('');
                        setEntryDate(todayIso());
                      }}
                      className="glow-btn-blue px-3.5 py-2 rounded-xl text-xs font-bold cursor-pointer"
                    >
                      + Add Payment
                    </button>
                    <button
                      onClick={handleDownloadStatement}
                      className="px-3 py-2 rounded-xl bg-white/10 text-xs font-medium text-white inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" /> Statement
                    </button>
                    <button
                      onClick={() => window.print()}
                      className="px-3 py-2 rounded-xl bg-white/10 text-xs font-medium text-white inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Printer className="w-3.5 h-3.5" /> Print
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div className="rounded-xl bg-black/45 border border-white/10 p-3">
                    <span className="text-[11px] text-slate-400 block">Total Billed</span>
                    <span className="text-base font-bold font-mono-nums text-white">
                      {fmtRs(liveCustomer.totalBilled)}
                    </span>
                  </div>
                  <div className="rounded-xl bg-black/45 border border-white/10 p-3">
                    <span className="text-[11px] text-slate-400 block">Amount Received</span>
                    <span className="text-base font-bold font-mono-nums text-emerald-400">
                      {fmtRs(liveCustomer.totalPaid)}
                    </span>
                  </div>
                  <div className="rounded-xl bg-black/45 border border-amber-400/30 p-3">
                    <span className="text-[11px] text-amber-300 block">Remaining Credit</span>
                    <span className="text-base font-bold font-mono-nums text-amber-300">
                      {fmtRs(liveCustomer.remainingBalance)}
                    </span>
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs sm:text-sm">
                    <thead className="bg-black/50 text-xs uppercase text-slate-400 border-b border-white/10">
                      <tr>
                        <th className="px-3 py-2.5">Date</th>
                        <th className="px-3 py-2.5">Item / Details</th>
                        <th className="px-3 py-2.5 text-right">Total Bill</th>
                        <th className="px-3 py-2.5 text-right">Paid</th>
                        <th className="px-3 py-2.5 text-right no-print">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5">
                      {khataEntries.map((en) => (
                        <tr key={en.id}>
                          <td className="px-3 py-2.5 font-mono-nums text-xs text-slate-300">{en.date}</td>
                          <td className="px-3 py-2.5 text-slate-100">{en.itemDescription}</td>
                          <td className="px-3 py-2.5 text-right font-mono-nums text-white">
                            {fmtRs(en.totalBill)}
                          </td>
                          <td className="px-3 py-2.5 text-right font-mono-nums text-emerald-400">
                            {fmtRs(en.amountPaid)}
                          </td>
                          <td className="px-3 py-2.5 text-right no-print">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                onClick={() => {
                                  setEntryModal('edit');
                                  setEditingEntryId(en.id);
                                  setItemDesc(en.itemDescription);
                                  setTotalBill(String(en.totalBill));
                                  setAmountPaid(String(en.amountPaid));
                                  setEntryDate(en.date);
                                }}
                                className="p-1 rounded-lg text-sky-300 hover:bg-sky-500/15 cursor-pointer"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                              </button>
                              {confirmDeleteEntryId === en.id ? (
                                <button
                                  onClick={async () => {
                                    await deleteKhataEntry(liveCustomer.id, en.id);
                                    setConfirmDeleteEntryId(null);
                                  }}
                                  className="px-2 py-0.5 rounded bg-red-600 text-[11px] font-bold text-white cursor-pointer"
                                >
                                  Confirm
                                </button>
                              ) : (
                                <button
                                  onClick={() => setConfirmDeleteEntryId(en.id)}
                                  className="p-1 rounded-lg text-red-400 hover:bg-red-500/15 cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                      {khataEntries.length === 0 && (
                        <tr>
                          <td colSpan={5} className="py-8 text-center text-xs text-slate-400">
                            No items or payments recorded for {liveCustomer.name} yet.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </>
            ) : (
              <div className="py-16 text-center text-sm text-slate-400">
                Select a customer on the left or click ADD NAME to manage their Khata account.
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: SHOP REPORTS */}
      {subTab === 'reports' && (
        <div className="glass-panel rounded-2xl p-5 sm:p-6 space-y-5">
          <div className="flex flex-wrap gap-2">
            {[
              { id: 'daily', label: 'Daily Report' },
              { id: 'weekly', label: 'Weekly Report' },
              { id: 'monthly', label: 'Monthly Report' },
              { id: 'customer', label: 'Customer-wise Report' },
              { id: 'credit', label: 'Total Credit Report' },
              { id: 'expense', label: 'Expense Report' },
              { id: 'pnl', label: 'Profit & Loss Report' },
            ].map((r) => (
              <button
                key={r.id}
                onClick={() => setReportType(r.id as typeof reportType)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer ${
                  reportType === r.id
                    ? 'bg-purple-600 text-white'
                    : 'bg-white/5 text-slate-300 hover:bg-white/10'
                }`}
              >
                {r.label}
              </button>
            ))}
          </div>

          {reportType === 'daily' && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="rounded-xl bg-black/45 p-4">
                <p className="text-xs text-slate-400">Today Income</p>
                <p className="text-xl font-bold font-mono-nums text-emerald-400">{fmtRs(metrics.todayEarning)}</p>
              </div>
              <div className="rounded-xl bg-black/45 p-4">
                <p className="text-xs text-slate-400">Today Expenses</p>
                <p className="text-xl font-bold font-mono-nums text-red-400">{fmtRs(metrics.todayExpenses)}</p>
              </div>
              <div className="rounded-xl bg-black/45 p-4">
                <p className="text-xs text-slate-400">Net Daily P&L</p>
                <p className="text-xl font-bold font-mono-nums text-amber-300">{fmtRs(metrics.dailyPnl)}</p>
              </div>
            </div>
          )}

          {reportType === 'weekly' && (
            <div className="space-y-2">
              <p className="text-xs text-slate-400">Last 7 Days Transactions ({weeklyFiltered.length})</p>
              <div className="grid grid-cols-2 gap-4">
                <div className="rounded-xl bg-black/45 p-4">
                  <p className="text-xs text-slate-400">7-Day Earnings</p>
                  <p className="text-xl font-bold font-mono-nums text-emerald-400">
                    {fmtRs(weeklyFiltered.filter((x) => x.type === 'earning').reduce((s, x) => s + x.amount, 0))}
                  </p>
                </div>
                <div className="rounded-xl bg-black/45 p-4">
                  <p className="text-xs text-slate-400">7-Day Expenses</p>
                  <p className="text-xl font-bold font-mono-nums text-red-400">
                    {fmtRs(weeklyFiltered.filter((x) => x.type === 'expense').reduce((s, x) => s + x.amount, 0))}
                  </p>
                </div>
              </div>
            </div>
          )}

          {(reportType === 'monthly' || reportType === 'pnl') && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="rounded-xl bg-black/45 p-4">
                <p className="text-xs text-slate-400">Monthly Income</p>
                <p className="text-xl font-bold font-mono-nums text-emerald-400">{fmtRs(metrics.monthlyIncome)}</p>
              </div>
              <div className="rounded-xl bg-black/45 p-4">
                <p className="text-xs text-slate-400">Monthly Expenses</p>
                <p className="text-xl font-bold font-mono-nums text-red-400">{fmtRs(metrics.monthlyExpenses)}</p>
              </div>
              <div className="rounded-xl bg-black/45 p-4">
                <p className="text-xs text-slate-400">Net Profit / Loss</p>
                <p className="text-xl font-bold font-mono-nums text-amber-300">
                  {fmtRs(metrics.monthlyIncome - metrics.monthlyExpenses)}
                </p>
              </div>
            </div>
          )}

          {(reportType === 'customer' || reportType === 'credit') && (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="text-xs uppercase text-slate-400 border-b border-white/10">
                  <tr>
                    <th className="py-2">Customer</th>
                    <th className="py-2 text-right">Billed</th>
                    <th className="py-2 text-right">Paid</th>
                    <th className="py-2 text-right">Udhaar Remaining</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {customers.map((c) => (
                    <tr key={c.id}>
                      <td className="py-2.5 text-white font-medium">{c.name}</td>
                      <td className="py-2.5 text-right font-mono-nums">{fmtRs(c.totalBilled)}</td>
                      <td className="py-2.5 text-right font-mono-nums text-emerald-400">{fmtRs(c.totalPaid)}</td>
                      <td className="py-2.5 text-right font-mono-nums text-amber-300 font-bold">
                        {fmtRs(c.remainingBalance)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {reportType === 'expense' && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {EXPENSE_CATEGORIES.map((cat) => {
                const sum = transactions
                  .filter((x) => x.type === 'expense' && x.category === cat)
                  .reduce((s, x) => s + x.amount, 0);
                return (
                  <div key={cat} className="rounded-xl bg-black/45 p-3.5">
                    <span className="text-xs text-slate-400 block">{cat}</span>
                    <span className="text-base font-bold font-mono-nums text-red-300">{fmtRs(sum)}</span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Transaction Modal */}
      {txModal && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="glass-panel max-w-md w-full rounded-2xl p-6 space-y-4">
            <h3 className="text-lg font-bold text-white">
              {txModal === 'earning' ? t.addEarning : t.addExpense}
            </h3>
            <div className="space-y-3">
              <input
                type="date"
                value={txDate}
                onChange={(e) => setTxDate(e.target.value)}
                className="w-full rounded-xl bg-black/60 border border-white/15 px-3.5 py-2.5 text-sm text-white"
              />
              <input
                type="text"
                value={txDesc}
                onChange={(e) => setTxDesc(e.target.value)}
                placeholder={txModal === 'earning' ? 'Item / Sale Description' : 'Expense Description'}
                className="w-full rounded-xl bg-black/60 border border-white/15 px-3.5 py-2.5 text-sm text-white"
              />
              <input
                type="number"
                value={txAmount}
                onChange={(e) => setTxAmount(e.target.value)}
                placeholder="Amount (Rs.)"
                className="w-full rounded-xl bg-black/60 border border-white/15 px-3.5 py-2.5 text-sm text-white font-mono-nums"
              />
              <select
                value={txMethod}
                onChange={(e) => setTxMethod(e.target.value as (typeof PAYMENT_METHODS)[number])}
                className="w-full rounded-xl bg-black/60 border border-white/15 px-3.5 py-2.5 text-sm text-white"
              >
                {PAYMENT_METHODS.map((m) => (
                  <option key={m} value={m} className="bg-slate-900">
                    {m} {m === 'Credit' ? (txModal === 'earning' ? '(Udhaar - Excluded from Cash)' : '(Supplier Payable)') : ''}
                  </option>
                ))}
              </select>
              {txModal === 'expense' && (
                <select
                  value={txCategory}
                  onChange={(e) => setTxCategory(e.target.value)}
                  className="w-full rounded-xl bg-black/60 border border-white/15 px-3.5 py-2.5 text-sm text-white"
                >
                  {EXPENSE_CATEGORIES.map((c) => (
                    <option key={c} value={c} className="bg-slate-900">
                      {c}
                    </option>
                  ))}
                </select>
              )}
            </div>
            <div className="flex justify-end gap-2.5 pt-2">
              <button
                onClick={() => setTxModal(null)}
                className="px-4 py-2 rounded-xl bg-white/10 text-xs font-medium text-white cursor-pointer"
              >
                {t.cancel}
              </button>
              <button onClick={handleSaveTx} className="glow-btn-gold px-5 py-2 rounded-xl text-xs font-bold cursor-pointer">
                {t.save}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add Customer Modal */}
      {addCustOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="glass-panel max-w-md w-full rounded-2xl p-6 space-y-4">
            <h3 className="text-lg font-bold text-white">Add Khata Customer</h3>
            <div className="space-y-3">
              <input
                type="text"
                value={newCustName}
                onChange={(e) => setNewCustName(e.target.value)}
                placeholder="Customer Full Name (e.g. Ahmed)"
                className="w-full rounded-xl bg-black/60 border border-white/15 px-3.5 py-2.5 text-sm text-white"
              />
              <input
                type="text"
                value={newCustPhone}
                onChange={(e) => setNewCustPhone(e.target.value)}
                placeholder="Phone Number (Optional)"
                className="w-full rounded-xl bg-black/60 border border-white/15 px-3.5 py-2.5 text-sm text-white"
              />
              <input
                type="number"
                value={newCustPrev}
                onChange={(e) => setNewCustPrev(e.target.value)}
                placeholder="Previous Outstanding Balance (Rs.)"
                className="w-full rounded-xl bg-black/60 border border-white/15 px-3.5 py-2.5 text-sm text-white font-mono-nums"
              />
            </div>
            <div className="flex justify-end gap-2.5">
              <button
                onClick={() => setAddCustOpen(false)}
                className="px-4 py-2 rounded-xl bg-white/10 text-xs font-medium text-white cursor-pointer"
              >
                {t.cancel}
              </button>
              <button onClick={handleCreateCustomer} className="glow-btn-gold px-5 py-2 rounded-xl text-xs font-bold cursor-pointer">
                Create Account
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Khata Entry Modal */}
      {entryModal && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="glass-panel max-w-md w-full rounded-2xl p-6 space-y-4">
            <h3 className="text-lg font-bold text-white">
              {entryModal === 'payment' ? 'Add Payment Received' : entryModal === 'edit' ? 'Edit Khata Entry' : 'Add New Purchase / Item'}
            </h3>
            <div className="space-y-3">
              <input
                type="date"
                value={entryDate}
                onChange={(e) => setEntryDate(e.target.value)}
                className="w-full rounded-xl bg-black/60 border border-white/15 px-3.5 py-2.5 text-sm text-white"
              />
              <input
                type="text"
                value={itemDesc}
                onChange={(e) => setItemDesc(e.target.value)}
                placeholder="Item Description / Notes"
                className="w-full rounded-xl bg-black/60 border border-white/15 px-3.5 py-2.5 text-sm text-white"
              />
              {entryModal !== 'payment' && (
                <input
                  type="number"
                  value={totalBill}
                  onChange={(e) => setTotalBill(e.target.value)}
                  placeholder="Total Bill (Rs.)"
                  className="w-full rounded-xl bg-black/60 border border-white/15 px-3.5 py-2.5 text-sm text-white font-mono-nums"
                />
              )}
              <input
                type="number"
                value={amountPaid}
                onChange={(e) => setAmountPaid(e.target.value)}
                placeholder="Amount Received Today (Rs.)"
                className="w-full rounded-xl bg-black/60 border border-white/15 px-3.5 py-2.5 text-sm text-white font-mono-nums"
              />
            </div>
            <div className="flex justify-end gap-2.5">
              <button
                onClick={() => setEntryModal(null)}
                className="px-4 py-2 rounded-xl bg-white/10 text-xs font-medium text-white cursor-pointer"
              >
                {t.cancel}
              </button>
              <button onClick={handleSaveKhataEntry} className="glow-btn-gold px-5 py-2 rounded-xl text-xs font-bold cursor-pointer">
                {t.save}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
