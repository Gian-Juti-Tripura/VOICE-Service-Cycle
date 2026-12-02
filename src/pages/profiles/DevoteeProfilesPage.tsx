import React, { useState, useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import { 
  User, 
  Plus, 
  Search, 
  Share2, 
  ShieldCheck, 
  X, 
  Building,
  Edit3,
  Trash2,
  Lock,
  Download,
  RotateCcw,
  Camera,
  Save,
  Check,
  BookOpen,
  Award,
  Quote,
  ArrowRight,
  Layers,
  FileText,
  Copy,
  Printer,
  ChevronDown
} from "lucide-react";
import { jsPDF } from "jspdf";
import { useLanguage } from "../../context/LanguageContext";
import { 
  INITIAL_DEVOTEES_DATA, 
  SPIRITUAL_LINEAGE_DATA,
  type DevoteeProfile, 
  type NectarDrop,
  type SpiritualLineageProfile 
} from "../../data/devoteeProfilesData";
import { triggerHaptic } from "../../utils/haptics";
import toast from "react-hot-toast";

const STORAGE_KEY = "advaita_voice_devotees_profiles_v1";
const ADMIN_MODE_KEY = "advaita_voice_profiles_admin_mode";

export default function DevoteeProfilesPage() {
  const { language } = useLanguage();
  const isBn = language === "bn";
  const [searchParams, setSearchParams] = useSearchParams();

  // Primary Tab: Lineage vs Residents
  const paramTab = searchParams.get("tab");
  const [activeViewTab, setActiveViewTab] = useState<"LINEAGE" | "RESIDENTS">(
    paramTab === "residents" ? "RESIDENTS" : "LINEAGE"
  );

  // Lineage Modal State
  const [selectedLineage, setSelectedLineage] = useState<SpiritualLineageProfile | null>(null);
  const [lineageModalTab, setLineageModalTab] = useState<"BIO" | "ACHIEVEMENTS" | "BOOKS" | "QUOTES" | "VOICE">("BIO");
  const [lineageSearchQuery, setLineageSearchQuery] = useState("");

  // Admin Mode State (Persisted)
  const [isAdminMode, setIsAdminMode] = useState<boolean>(() => {
    const saved = localStorage.getItem(ADMIN_MODE_KEY);
    return saved !== null ? saved === "true" : true;
  });

  const toggleAdminMode = () => {
    triggerHaptic("medium");
    setIsAdminMode(prev => {
      const next = !prev;
      localStorage.setItem(ADMIN_MODE_KEY, String(next));
      toast.success(next 
        ? (isBn ? "অ্যাডমিন মোড সক্রিয় 🛡️ (সম্পাদনা সুবিধা উন্মুক্ত)" : "Admin Mode Enabled 🛡️ (Editing Unlocked)") 
        : (isBn ? "দর্শক মোড সক্রিয় 👁️" : "Visitor Mode Enabled 👁️")
      );
      return next;
    });
  };

  // Load Devotees from LocalStorage or Initial Seed Data
  const [devotees, setDevotees] = useState<DevoteeProfile[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        return JSON.parse(saved);
      }
    } catch (e) {
      console.error("Error loading devotees data from storage:", e);
    }
    return INITIAL_DEVOTEES_DATA;
  });

  // Save changes to LocalStorage whenever devotees change
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(devotees));
    } catch (e) {
      console.error("Error saving devotees data:", e);
    }
  }, [devotees]);

  // Deep linking to specific Acharya from URL
  useEffect(() => {
    const personParam = searchParams.get("person");
    if (personParam) {
      const match = SPIRITUAL_LINEAGE_DATA.find(p => p.id === personParam);
      if (match) {
        setSelectedLineage(match);
        setActiveViewTab("LINEAGE");
      }
    }
  }, [searchParams]);

  // Resident Devotee Search & Filter States
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedDept, setSelectedDept] = useState("ALL");
  const [selectedBlood, setSelectedBlood] = useState("ALL");

  // Modal State for Adding New Devotee
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [newDevotee, setNewDevotee] = useState<Partial<DevoteeProfile>>({
    name: "",
    spiritualName: "",
    phone: "",
    gmail: "",
    birthday: "",
    address: "",
    bloodGroup: "O+",
    department: "CSE",
    institute: "University of Chittagong",
    serviceType: "IYF",
    roleBadge: "IYF Seva Member"
  });

  // Modal State for Editing Existing Devotee
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [editingDevotee, setEditingDevotee] = useState<DevoteeProfile | null>(null);

  // Expandable Nectar Notes toggle & form state (hidden by default to keep cards clean)
  const [expandedNectarId, setExpandedNectarId] = useState<string | null>(null);
  const [openNectarFormId, setOpenNectarFormId] = useState<string | null>(null);
  const [nectarText, setNectarText] = useState("");
  const [nectarAuthor, setNectarAuthor] = useState("");
  const [nectarTag, setNectarTag] = useState("সাধনা নিষ্ঠা");

  // Predefined quick nectar tags
  const QUICK_TAGS = isBn
    ? ["নম্র স্বভাব", "সময়নিষ্ঠ সেবা", "সাধনা নিষ্ঠা", "মধুর কীর্তনীয়া", "উৎসাহী প্রচারক", "প্রসাদ সেবা", "শাস্ত্রীয় প্রজ্ঞা", "শান্ত স্বভাব"]
    : ["Humble Nature", "Punctual Seva", "Sadhana Dedication", "Sweet Kirtan", "Enthusiastic Preacher", "Prasadam Seva", "Scriptural Wisdom", "Peaceful"];

  // Helper to compress image
  const compressImage = (file: File, callback: (base64: string) => void) => {
    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement("canvas");
        const maxDim = 600;
        let width = img.width;
        let height = img.height;
        if (width > height) {
          if (width > maxDim) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          }
        } else {
          if (height > maxDim) {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (ctx) {
          ctx.drawImage(img, 0, 0, width, height);
          const compressed = canvas.toDataURL("image/jpeg", 0.8);
          callback(compressed);
        }
      };
      img.src = event.target?.result as string;
    };
    reader.readAsDataURL(file);
  };

  // Handle Photo Upload
  const handlePhotoUpload = (devoteeId: string, e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      toast.error(isBn ? "অনুগ্রহ করে একটি ছবি নির্বাচন করুন!" : "Please select an image file!");
      return;
    }

    triggerHaptic("light");
    compressImage(file, (compressedBase64) => {
      setDevotees(prev => prev.map(dev => {
        if (dev.id === devoteeId) {
          return { ...dev, photo: compressedBase64 };
        }
        return dev;
      }));
      toast.success(isBn ? "ছবি সফলভাবে আপলোড হয়েছে! 📸" : "Photo uploaded successfully! 📸");
    });
  };

  // Multi-Format Export Dropdown State
  const [showExportMenu, setShowExportMenu] = useState(false);

  // 1. Export Official Landscape PDF Directory
  const handleExportProfilesPDF = () => {
    triggerHaptic("success");
    try {
      const doc = new jsPDF({
        orientation: "landscape",
        unit: "pt",
        format: "a4"
      });

      // Top Decorative Gold Header
      doc.setFillColor(245, 158, 11);
      doc.rect(0, 0, 842, 45, "F");

      doc.setTextColor(15, 23, 42);
      doc.setFontSize(15);
      doc.setFont("helvetica", "bold");
      doc.text("ADVAITA VOICE • ISKCON YOUTH FORUM (IYF) CHITTAGONG", 421, 23, { align: "center" });

      doc.setFontSize(9.5);
      doc.setFont("helvetica", "normal");
      doc.text(`Official Devotee Directory & Seva Ledger • Devotees: ${devotees.length} • Generated: ${new Date().toLocaleDateString()}`, 421, 38, { align: "center" });

      let y = 68;

      const drawTableHeader = (currentY: number) => {
        doc.setFillColor(30, 41, 59);
        doc.rect(20, currentY - 13, 802, 18, "F");
        doc.setTextColor(255, 255, 255);
        doc.setFontSize(8.5);
        doc.setFont("helvetica", "bold");

        doc.text("SL", 25, currentY);
        doc.text("Full Name", 50, currentY);
        doc.text("Spiritual Name", 160, currentY);
        doc.text("Dept", 270, currentY);
        doc.text("Blood", 340, currentY);
        doc.text("Phone", 380, currentY);
        doc.text("Email", 470, currentY);
        doc.text("Address", 600, currentY);
        doc.text("Service Role", 690, currentY);
      };

      drawTableHeader(y);
      y += 16;

      devotees.forEach((d, idx) => {
        if (y > 545) {
          doc.addPage();
          y = 35;
          drawTableHeader(y);
          y += 16;
        }

        if (idx % 2 === 1) {
          doc.setFillColor(248, 250, 252);
          doc.rect(20, y - 11, 802, 15, "F");
        }

        doc.setTextColor(30, 41, 59);
        doc.setFontSize(8);
        doc.setFont("helvetica", "normal");

        doc.text(String(d.sl), 25, y);
        doc.text(doc.splitTextToSize(d.name || "", 105)[0] || "", 50, y);
        doc.text(doc.splitTextToSize(d.spiritualName || "-", 105)[0] || "", 160, y);
        doc.text(doc.splitTextToSize(d.department || "-", 65)[0] || "", 270, y);
        doc.text(d.bloodGroup || "-", 340, y);
        doc.text(d.phone || "-", 380, y);
        doc.text(doc.splitTextToSize(d.gmail || "-", 125)[0] || "", 470, y);
        doc.text(doc.splitTextToSize(d.address || "-", 85)[0] || "", 600, y);
        doc.text(doc.splitTextToSize(d.roleBadge || d.serviceType || "-", 130)[0] || "", 690, y);

        y += 15;
      });

      doc.save(`Advaita_VOICE_Devotees_Directory_${new Date().toISOString().split("T")[0]}.pdf`);
      toast.success(isBn ? "অফিসিয়াল PDF ডিরেক্টরি ডাউনলোড হয়েছে! 📄" : "Official PDF Directory downloaded! 📄");
      setShowExportMenu(false);
    } catch (err) {
      console.error(err);
      toast.error("Failed to generate PDF");
    }
  };

  // 2. Export Styled Excel Spreadsheet (.xls format)
  const handleExportProfilesExcel = () => {
    triggerHaptic("success");
    try {
      const tableHtml = `
        <html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40">
        <head><meta charset="utf-8" /></head>
        <body>
          <table border="1" style="border-collapse: collapse; font-family: Arial, sans-serif;">
            <thead>
              <tr style="background-color: #f59e0b; color: #000000; font-weight: bold; height: 36px;">
                <th colspan="11" style="font-size: 15px; text-align: center;">ADVAITA VOICE • ISKCON YOUTH FORUM (IYF) DEVOTEE DIRECTORY</th>
              </tr>
              <tr style="background-color: #1e293b; color: #ffffff; font-weight: bold; height: 28px;">
                <th>SL</th>
                <th>Full Name</th>
                <th>Spiritual Name</th>
                <th>Department</th>
                <th>Institute</th>
                <th>Blood Group</th>
                <th>Phone Number</th>
                <th>Email Address</th>
                <th>Home Address</th>
                <th>Birthday</th>
                <th>Service Role</th>
              </tr>
            </thead>
            <tbody>
              ${devotees.map((d, i) => `
                <tr style="background-color: ${i % 2 === 0 ? '#ffffff' : '#f8fafc'}; height: 24px;">
                  <td style="text-align: center;">${d.sl}</td>
                  <td><b>${d.name}</b></td>
                  <td>${d.spiritualName || ''}</td>
                  <td>${d.department}</td>
                  <td>${d.institute}</td>
                  <td style="text-align: center;">${d.bloodGroup}</td>
                  <td style="mso-number-format:'\\@';">${d.phone}</td>
                  <td>${d.gmail}</td>
                  <td>${d.address}</td>
                  <td>${d.birthday}</td>
                  <td>${d.roleBadge || d.serviceType}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </body>
        </html>
      `;
      const blob = new Blob([tableHtml], { type: "application/vnd.ms-excel;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `Advaita_VOICE_Devotees_${new Date().toISOString().split("T")[0]}.xls`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      toast.success(isBn ? "এক্সেল স্প্রেডশীট (.xls) ডাউনলোড হয়েছে! 📊" : "Excel Spreadsheet (.xls) downloaded! 📊");
      setShowExportMenu(false);
    } catch (err) {
      console.error(err);
      toast.error("Failed to generate Excel file");
    }
  };

  // 3. Export UTF-8 BOM CSV File
  const handleExportProfilesCSV = () => {
    triggerHaptic("success");
    try {
      const headers = ["SL", "Name", "Spiritual Name", "Phone", "Email", "Department", "Institute", "Blood Group", "Address", "Birthday", "Service Role"];
      const rows = devotees.map(d => [
        d.sl,
        `"${(d.name || "").replace(/"/g, '""')}"`,
        `"${(d.spiritualName || "").replace(/"/g, '""')}"`,
        `"${d.phone || ""}"`,
        `"${d.gmail || ""}"`,
        `"${(d.department || "").replace(/"/g, '""')}"`,
        `"${(d.institute || "").replace(/"/g, '""')}"`,
        `"${d.bloodGroup || ""}"`,
        `"${(d.address || "").replace(/"/g, '""')}"`,
        `"${d.birthday || ""}"`,
        `"${(d.roleBadge || d.serviceType || "").replace(/"/g, '""')}"`
      ]);

      const csvContent = "\uFEFF" + [headers.join(","), ...rows.map(e => e.join(","))].join("\n");
      const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `Advaita_VOICE_Devotees_${new Date().toISOString().split("T")[0]}.csv`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      toast.success(isBn ? "CSV ডিরেক্টরি ডাউনলোড হয়েছে! 📁" : "Devotees Directory (CSV) downloaded! 📁");
      setShowExportMenu(false);
    } catch (err) {
      console.error(err);
      toast.error("Failed to export CSV");
    }
  };

  // 4. Export JSON Full Backup
  const handleExportProfilesJSON = () => {
    triggerHaptic("success");
    try {
      const jsonContent = JSON.stringify(devotees, null, 2);
      const blob = new Blob([jsonContent], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `Advaita_VOICE_Devotees_Backup_${new Date().toISOString().split("T")[0]}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      toast.success(isBn ? "JSON ব্যাকআপ ফাইল ডাউনলোড হয়েছে! 💾" : "JSON Backup downloaded! 💾");
      setShowExportMenu(false);
    } catch (err) {
      console.error(err);
      toast.error("Failed to export JSON");
    }
  };

  // 5. Direct Print
  const handlePrintDirectory = () => {
    triggerHaptic("selection");
    setShowExportMenu(false);
    window.print();
  };

  // 6. Copy All Contacts to Clipboard
  const handleCopyContacts = () => {
    triggerHaptic("success");
    try {
      const text = devotees.map(d => `${d.sl}. ${d.spiritualName || d.name} (${d.department}) - 📞 ${d.phone} [🩸 ${d.bloodGroup}]`).join("\n");
      navigator.clipboard.writeText(text);
      toast.success(isBn ? "সকল কন্টাক্ট ক্লিপবোর্ডে কপি হয়েছে! 📋" : "Contacts list copied to clipboard! 📋");
      setShowExportMenu(false);
    } catch (err) {
      console.error(err);
      toast.error("Failed to copy contacts");
    }
  };

  // Reset to initial seed data
  const handleResetToSeedData = () => {
    triggerHaptic("warning");
    if (!window.confirm(isBn ? "আপনি কি সমস্ত প্রোফাইল প্রাথমিক ডিফল্ট তথ্যে রিসেট করতে চান?" : "Reset all profiles to initial default data?")) return;
    setDevotees(INITIAL_DEVOTEES_DATA);
    localStorage.removeItem(STORAGE_KEY);
    toast.success(isBn ? "ডিফল্ট ভক্ত তালিকা সফলভাবে পুনঃস্থাপন হয়েছে!" : "Reset to default devotee profiles!");
  };

  // Handle Add Nectar Drop
  const handleAddNectarDrop = (devoteeId: string) => {
    if (!nectarText.trim()) {
      toast.error(isBn ? "অনুগ্রহ করে সদ্গুণাবলী লিখুন!" : "Please write the nectar drop description!");
      return;
    }
    const newDrop: NectarDrop = {
      id: "nd_" + Date.now(),
      text: nectarText.trim(),
      author: nectarAuthor.trim() || (isBn ? "বেনামী শুভাকাঙ্ক্ষী" : "Well Wisher"),
      date: new Date().toISOString().split("T")[0],
      tag: nectarTag
    };

    setDevotees(prev => prev.map(dev => {
      if (dev.id === devoteeId) {
        return {
          ...dev,
          nectarDrops: [...(dev.nectarDrops || []), newDrop]
        };
      }
      return dev;
    }));

    setNectarText("");
    setNectarAuthor("");
    setOpenNectarFormId(null);
    triggerHaptic("success");
    toast.success(isBn ? "ভক্তের সদ্গুণাবলী (অমৃতবিন্দু) যুক্ত হয়েছে! ✨" : "Nectar drop added successfully! ✨");
  };

  // Handle Delete Nectar Drop
  const handleDeleteNectarDrop = (devoteeId: string, dropId: string) => {
    triggerHaptic("light");
    setDevotees(prev => prev.map(dev => {
      if (dev.id === devoteeId) {
        return {
          ...dev,
          nectarDrops: dev.nectarDrops.filter(nd => nd.id !== dropId)
        };
      }
      return dev;
    }));
    toast.success(isBn ? "অমৃতবিন্দু অপসারিত হয়েছে।" : "Nectar drop removed.");
  };

  // Handle Create New Devotee Profile
  const handleCreateDevotee = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newDevotee.name || !newDevotee.phone) {
      toast.error(isBn ? "নাম ও ফোন নম্বর বাধ্যতামূলক!" : "Name and Phone are mandatory!");
      return;
    }

    const created: DevoteeProfile = {
      id: "dev_" + Date.now(),
      sl: devotees.length + 1,
      name: newDevotee.name.trim(),
      spiritualName: newDevotee.spiritualName?.trim(),
      phone: newDevotee.phone.trim(),
      gmail: newDevotee.gmail?.trim() || `${newDevotee.name?.toLowerCase().replace(/\s+/g, "")}@gmail.com`,
      birthday: newDevotee.birthday || "2002-01-01",
      address: newDevotee.address?.trim() || "Chittagong",
      bloodGroup: newDevotee.bloodGroup || "O+",
      department: newDevotee.department?.trim() || "General",
      institute: newDevotee.institute?.trim() || "University of Chittagong",
      serviceType: newDevotee.serviceType || "IYF",
      roleBadge: newDevotee.roleBadge?.trim() || "IYF Seva Member",
      guardianNumber: newDevotee.guardianNumber?.trim(),
      nationalId: newDevotee.nationalId?.trim(),
      photo: newDevotee.photo,
      nectarDrops: []
    };

    setDevotees(prev => [...prev, created]);
    setIsAddModalOpen(false);
    setNewDevotee({
      name: "",
      spiritualName: "",
      phone: "",
      gmail: "",
      birthday: "",
      address: "",
      bloodGroup: "O+",
      department: "CSE",
      institute: "University of Chittagong",
      serviceType: "IYF",
      roleBadge: "IYF Seva Member"
    });
    triggerHaptic("success");
    toast.success(isBn ? "নতুন ভক্তের প্রোফাইল যুক্ত হয়েছে! 🎉" : "New devotee profile created! 🎉");
  };

  // Handle Edit Save Devotee Profile
  const handleSaveEditDevotee = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingDevotee) return;

    setDevotees(prev => prev.map(dev => {
      if (dev.id === editingDevotee.id) {
        return editingDevotee;
      }
      return dev;
    }));

    setIsEditModalOpen(false);
    setEditingDevotee(null);
    triggerHaptic("success");
    toast.success(isBn ? "প্রোফাইল তথ্য সফলভাবে আপডেট হয়েছে! ✅" : "Profile updated successfully! ✅");
  };

  // Handle Delete Devotee
  const handleDeleteDevotee = (id: string, name: string) => {
    triggerHaptic("warning");
    if (!window.confirm(isBn ? `আপনি কি নিশ্চিতভাবে "${name}"-এর প্রোফাইল মুছে ফেলতে চান?` : `Are you sure you want to delete "${name}"?`)) return;

    setDevotees(prev => prev.filter(dev => dev.id !== id));
    toast.success(isBn ? "প্রোফাইল মুছে ফেলা হয়েছে।" : "Devotee profile deleted.");
  };

  // Share Devotee Contact Info
  const handleShareDevotee = (devotee: DevoteeProfile) => {
    triggerHaptic("selection");
    const text = `🌸 Advaita VOICE Devotee Contact 🌸\nName: ${devotee.name} (${devotee.spiritualName || devotee.name})\nPhone: ${devotee.phone}\nEmail: ${devotee.gmail}\nDept: ${devotee.department} (${devotee.institute})\nBlood: ${devotee.bloodGroup}\nAddress: ${devotee.address}\nRole: ${devotee.serviceType}`;

    if (navigator.share) {
      navigator.share({
        title: `${devotee.name} - VOICE Profile`,
        text: text
      }).catch(() => {});
    } else {
      navigator.clipboard.writeText(text);
      toast.success(isBn ? "ভক্তের যোগাযোগের তথ্য ক্লিপবোর্ডে কপি হয়েছে!" : "Devotee info copied to clipboard!");
    }
  };

  // Filtered Lineage Masters
  const filteredLineage = SPIRITUAL_LINEAGE_DATA.filter(master => {
    const q = lineageSearchQuery.toLowerCase();
    return !q || 
      master.name.toLowerCase().includes(q) || 
      master.nameBn.toLowerCase().includes(q) || 
      master.titleEn.toLowerCase().includes(q) ||
      master.titleBn.toLowerCase().includes(q) ||
      master.appearancePlace.toLowerCase().includes(q);
  });

  // Extract unique departments for filtering
  const departments = ["ALL", ...Array.from(new Set(devotees.map(d => d.department))).filter(Boolean)];
  const bloodGroups = ["ALL", "O+", "A+", "B+", "AB+", "O-", "A-", "B-", "AB-"];

  // Filter Devotees
  const filteredDevotees = devotees.filter(dev => {
    const matchesSearch = 
      dev.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (dev.spiritualName && dev.spiritualName.toLowerCase().includes(searchQuery.toLowerCase())) ||
      dev.department.toLowerCase().includes(searchQuery.toLowerCase()) ||
      dev.address.toLowerCase().includes(searchQuery.toLowerCase()) ||
      dev.phone.includes(searchQuery) ||
      dev.gmail.toLowerCase().includes(searchQuery.toLowerCase());

    const matchesDept = selectedDept === "ALL" || dev.department === selectedDept;
    const matchesBlood = selectedBlood === "ALL" || dev.bloodGroup === selectedBlood;

    return matchesSearch && matchesDept && matchesBlood;
  });

  return (
    <div className="min-h-screen bg-transparent text-slate-900 dark:text-slate-100 font-sans pb-24 transition-colors">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-4 sm:pt-6 space-y-5">

        {/* ================= MINIMAL CLEAN HEADER ================= */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-200/80 dark:border-slate-800">
          <div className="min-w-0">
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              {isBn ? "প্রোফাইল ও পরম্পরা" : "Profiles"}
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
              {isBn ? "আধ্যাত্মিক পরম্পরা ও নিবাসী ভক্ত ডিরেক্টরি" : "Spiritual Lineage & Resident Devotee Directory"}
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {activeViewTab === "RESIDENTS" && isAdminMode && (
              <button
                onClick={() => setIsAddModalOpen(true)}
                className="px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-semibold flex items-center gap-1.5 hover:opacity-90 transition-opacity cursor-pointer"
              >
                <Plus size={14} />
                <span>{isBn ? "যোগ করুন" : "Add Profile"}</span>
              </button>
            )}

            <button
              onClick={toggleAdminMode}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 border transition-colors cursor-pointer ${
                isAdminMode
                  ? "bg-amber-500/15 border-amber-500/30 text-amber-800 dark:text-amber-300"
                  : "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300"
              }`}
              title="Toggle Admin Edit Controls"
            >
              {isAdminMode ? <ShieldCheck size={13} /> : <Lock size={13} />}
              <span>{isAdminMode ? (isBn ? "অ্যাডমিন" : "Admin") : (isBn ? "দর্শক" : "View")}</span>
            </button>

            <div className="relative">
              <button
                onClick={() => { triggerHaptic("selection"); setShowExportMenu(prev => !prev); }}
                className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-1.5 transition-colors cursor-pointer"
                title="Export Directory"
              >
                <Download size={13} />
                <span>{isBn ? "এক্সপোর্ট" : "Export"}</span>
                <ChevronDown size={12} className={`transition-transform duration-150 ${showExportMenu ? "rotate-180" : ""}`} />
              </button>

              {showExportMenu && (
                <>
                  <div className="fixed inset-0 z-40" onClick={() => setShowExportMenu(false)} />
                  <div className="absolute right-0 mt-1.5 w-52 rounded-xl bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-slate-800 shadow-xl p-1 z-50 space-y-0.5">
                    <button onClick={handleExportProfilesPDF} className="w-full px-3 py-2 rounded-lg text-left text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2 cursor-pointer">
                      <FileText size={14} className="text-slate-400 shrink-0" />
                      <span>{isBn ? "পিডিএফ (.pdf)" : "PDF (.pdf)"}</span>
                    </button>
                    <button onClick={handleExportProfilesExcel} className="w-full px-3 py-2 rounded-lg text-left text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2 cursor-pointer">
                      <Layers size={14} className="text-slate-400 shrink-0" />
                      <span>{isBn ? "এক্সেল (.xls)" : "Excel (.xls)"}</span>
                    </button>
                    <button onClick={handleExportProfilesCSV} className="w-full px-3 py-2 rounded-lg text-left text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2 cursor-pointer">
                      <Download size={14} className="text-slate-400 shrink-0" />
                      <span>{isBn ? "সিএসভি (.csv)" : "CSV (.csv)"}</span>
                    </button>
                    <button onClick={handlePrintDirectory} className="w-full px-3 py-2 rounded-lg text-left text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2 cursor-pointer">
                      <Printer size={14} className="text-slate-400 shrink-0" />
                      <span>{isBn ? "প্রিন্ট" : "Print"}</span>
                    </button>
                    <button onClick={handleCopyContacts} className="w-full px-3 py-2 rounded-lg text-left text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2 cursor-pointer">
                      <Copy size={14} className="text-slate-400 shrink-0" />
                      <span>{isBn ? "কন্টাক্ট কপি" : "Copy Contacts"}</span>
                    </button>
                    <button onClick={handleExportProfilesJSON} className="w-full px-3 py-2 rounded-lg text-left text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2 cursor-pointer border-t border-slate-100 dark:border-slate-800">
                      <Save size={14} className="text-slate-400 shrink-0" />
                      <span>{isBn ? "জেসন ব্যাকআপ" : "JSON Backup"}</span>
                    </button>
                  </div>
                </>
              )}
            </div>

            {isAdminMode && (
              <button
                onClick={handleResetToSeedData}
                className="p-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-500 hover:text-rose-600 dark:hover:text-rose-400 transition-colors cursor-pointer"
                title={isBn ? "রিসেট" : "Reset Directory"}
                aria-label="Reset Directory"
              >
                <RotateCcw size={14} />
              </button>
            )}
          </div>
        </div>

        {/* ================= SEGMENTED TAB CONTROL ================= */}
        <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100/90 dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 max-w-md">
          <button
            onClick={() => { triggerHaptic("selection"); setActiveViewTab("LINEAGE"); setSearchParams({ tab: "lineage" }); }}
            className={`flex-1 py-2 px-3 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
              activeViewTab === "LINEAGE"
                ? "bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm"
                : "text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200"
            }`}
          >
            {isBn ? "আধ্যাত্মিক পরম্পরা (৪)" : "Spiritual Lineage (4)"}
          </button>

          <button
            onClick={() => { triggerHaptic("selection"); setActiveViewTab("RESIDENTS"); setSearchParams({ tab: "residents" }); }}
            className={`flex-1 py-2 px-3 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
              activeViewTab === "RESIDENTS"
                ? "bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm"
                : "text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200"
            }`}
          >
            {isBn ? `নিবাসী ভক্ত (${devotees.length})` : `Devotees (${devotees.length})`}
          </button>
        </div>

        {/* ================= TAB 1: SPIRITUAL LINEAGE ================= */}
        {activeViewTab === "LINEAGE" && (
          <div className="space-y-4">
            <div className="relative max-w-sm">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder={isBn ? "আচার্য খুঁজুন..." : "Search lineage..."}
                value={lineageSearchQuery}
                onChange={(e) => setLineageSearchQuery(e.target.value)}
                className="w-full pl-8 pr-8 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs focus:outline-none focus:ring-2 focus:ring-amber-500/40"
              />
              {lineageSearchQuery && (
                <button
                  onClick={() => setLineageSearchQuery("")}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  <X size={13} />
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredLineage.map((master) => (
                <div
                  key={master.id}
                  onClick={() => { triggerHaptic("selection"); setSelectedLineage(master); setLineageModalTab("BIO"); }}
                  className="group rounded-2xl bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border border-slate-200/90 dark:border-slate-800 p-4 sm:p-5 shadow-sm hover:shadow-md hover:border-amber-400/60 dark:hover:border-amber-500/40 transition-all flex flex-col justify-between gap-3.5 cursor-pointer"
                >
                  <div className="flex items-start gap-3.5 sm:gap-4">
                    <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-full overflow-hidden border border-slate-200 dark:border-slate-700 shrink-0 bg-slate-100 dark:bg-slate-800">
                      <img
                        src={master.photo}
                        alt={master.name}
                        className="w-full h-full object-cover object-top"
                      />
                    </div>

                    <div className="flex-1 min-w-0">
                      <span className="text-[10.5px] font-semibold uppercase tracking-wider text-amber-700 dark:text-amber-400">
                        {isBn ? master.roleBadgeBn : master.roleBadge}
                      </span>
                      <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white leading-snug mt-0.5 group-hover:text-amber-700 dark:group-hover:text-amber-300 transition-colors">
                        {isBn ? master.nameBn : master.name}
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-1">
                        {isBn ? master.titleBn : master.titleEn}
                      </p>
                      <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-1">
                        {isBn ? master.appearancePlaceBn : master.appearancePlace} • {master.appearanceDate}
                      </p>
                    </div>
                  </div>

                  <p className="text-xs sm:text-[13px] text-slate-600 dark:text-slate-300 leading-relaxed line-clamp-2">
                    {isBn ? master.bioBn : master.bioEn}
                  </p>

                  <div className="pt-2.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs">
                    <span className="text-slate-400 dark:text-slate-500 truncate pr-2">
                      {isBn ? master.spiritualMasterBn : master.spiritualMaster}
                    </span>
                    <span className="font-semibold text-amber-700 dark:text-amber-400 inline-flex items-center gap-1 shrink-0 group-hover:translate-x-0.5 transition-transform">
                      <span>{isBn ? "জীবনী" : "Biography"}</span>
                      <ArrowRight size={13} />
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ================= TAB 2: RESIDENT DEVOTEES DIRECTORY ================= */}
        {activeViewTab === "RESIDENTS" && (
          <div className="space-y-4">
            {/* Compact Filter Row */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
              <div className="relative flex-1">
                <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  placeholder={isBn ? "নাম, বিভাগ, জেলা বা ফোন খুঁজুন..." : "Search name, dept, phone..."}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-8 pr-8 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-amber-500/40"
                />
                {searchQuery && (
                  <button
                    onClick={() => setSearchQuery("")}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                  >
                    <X size={13} />
                  </button>
                )}
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <select
                  value={selectedDept}
                  onChange={(e) => setSelectedDept(e.target.value)}
                  className="flex-1 sm:flex-none px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 focus:outline-none"
                >
                  {departments.map(dept => (
                    <option key={dept} value={dept}>
                      {dept === "ALL" ? (isBn ? "সকল বিভাগ" : "All Depts") : dept}
                    </option>
                  ))}
                </select>

                <select
                  value={selectedBlood}
                  onChange={(e) => setSelectedBlood(e.target.value)}
                  className="flex-1 sm:flex-none px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 focus:outline-none"
                >
                  {bloodGroups.map(bg => (
                    <option key={bg} value={bg}>
                      {bg === "ALL" ? (isBn ? "সকল রক্ত" : "All Blood") : bg}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {filteredDevotees.length === 0 ? (
              <div className="p-10 text-center rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2">
                <User size={32} className="mx-auto text-slate-300 dark:text-slate-600" />
                <p className="text-xs sm:text-sm font-medium text-slate-500">
                  {isBn ? "কোনো ভক্তের প্রোফাইল পাওয়া যায়নি।" : "No devotee profiles found."}
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {filteredDevotees.map((devotee) => {
                  const notesCount = devotee.nectarDrops?.length || 0;
                  const isNotesExpanded = expandedNectarId === devotee.id;

                  return (
                    <div
                      key={devotee.id}
                      className="rounded-2xl bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border border-slate-200/90 dark:border-slate-800 shadow-sm hover:shadow-md transition-all p-4 sm:p-5 space-y-3.5"
                    >
                      {/* Header Row */}
                      <div className="flex items-start gap-3.5">
                        <div className="relative shrink-0">
                          <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800">
                            {devotee.photo ? (
                              <img
                                src={devotee.photo}
                                alt={devotee.name}
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center text-slate-500 dark:text-slate-300 font-bold text-lg">
                                {devotee.name.charAt(0)}
                              </div>
                            )}
                          </div>

                          {isAdminMode && (
                            <label
                              title={isBn ? "ছবি পরিবর্তন করুন" : "Upload Photo"}
                              className="absolute -bottom-1 -right-1 w-6 h-6 rounded-lg bg-slate-900 dark:bg-slate-700 text-white flex items-center justify-center shadow-sm cursor-pointer hover:scale-105 transition-transform border border-white dark:border-slate-800"
                            >
                              <Camera size={11} />
                              <input
                                type="file"
                                accept="image/*"
                                className="hidden"
                                onChange={(e) => handlePhotoUpload(devotee.id, e)}
                              />
                            </label>
                          )}
                        </div>

                        <div className="flex-1 min-w-0">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white truncate">
                                {devotee.name}
                              </h3>
                              {devotee.spiritualName && (
                                <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400 truncate">
                                  {devotee.spiritualName}
                                </p>
                              )}
                            </div>

                            <div className="flex items-center gap-0.5 shrink-0">
                              <button
                                onClick={() => handleShareDevotee(devotee)}
                                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                                title="Share"
                              >
                                <Share2 size={13} />
                              </button>
                              {isAdminMode && (
                                <>
                                  <button
                                    onClick={() => {
                                      setEditingDevotee(devotee);
                                      setIsEditModalOpen(true);
                                    }}
                                    className="p-1.5 rounded-lg text-slate-400 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                                    title="Edit"
                                  >
                                    <Edit3 size={13} />
                                  </button>
                                  <button
                                    onClick={() => handleDeleteDevotee(devotee.id, devotee.name)}
                                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                                    title="Delete"
                                  >
                                    <Trash2 size={13} />
                                  </button>
                                </>
                              )}
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5 flex-wrap mt-1">
                            <span className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                              {devotee.department} • {devotee.institute}
                            </span>
                            <span className="px-1.5 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-[10px] font-medium">
                              {devotee.roleBadge || devotee.serviceType}
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Clean Contact & Info Strip */}
                      <div className="grid grid-cols-2 gap-x-3 gap-y-1.5 px-3 py-2.5 rounded-xl bg-slate-50/80 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800 text-xs">
                        <a
                          href={`tel:${devotee.phone}`}
                          className="font-mono text-slate-700 dark:text-slate-200 hover:text-emerald-700 dark:hover:text-emerald-400 truncate"
                        >
                          {devotee.phone}
                        </a>
                        <div className="text-right font-semibold text-rose-600 dark:text-rose-400">
                          {devotee.bloodGroup}
                        </div>
                        <a
                          href={`mailto:${devotee.gmail}`}
                          className="text-slate-500 dark:text-slate-400 hover:underline truncate"
                        >
                          {devotee.gmail}
                        </a>
                        <div className="text-right text-slate-500 dark:text-slate-400 truncate">
                          {devotee.address}
                        </div>
                      </div>

                      {/* Collapsible Notes Footer (hidden unless expanded) */}
                      <div className="pt-1 flex items-center justify-between text-[11px]">
                        <button
                          type="button"
                          onClick={() => setExpandedNectarId(isNotesExpanded ? null : devotee.id)}
                          className="text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 font-medium cursor-pointer"
                        >
                          {isNotesExpanded
                            ? (isBn ? "মন্তব্য লুকান" : "Hide notes")
                            : (isBn ? `প্রশংসা (${notesCount})` : `Appreciation (${notesCount})`)}
                        </button>

                        {isNotesExpanded && (
                          <button
                            type="button"
                            onClick={() => setOpenNectarFormId(openNectarFormId === devotee.id ? null : devotee.id)}
                            className="text-amber-700 dark:text-amber-400 font-semibold hover:underline cursor-pointer"
                          >
                            {isBn ? "+ লিখুন" : "+ Add note"}
                          </button>
                        )}
                      </div>

                      {isNotesExpanded && (
                        <div className="space-y-2 pt-1 border-t border-slate-100 dark:border-slate-800">
                          {openNectarFormId === devotee.id && (
                            <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-2">
                              <textarea
                                rows={2}
                                value={nectarText}
                                onChange={(e) => setNectarText(e.target.value)}
                                placeholder={isBn ? "ভক্তের গুণকীর্তন লিখুন..." : "Write a note of appreciation..."}
                                className="w-full p-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs focus:outline-none"
                              />
                              <div className="flex items-center gap-2 flex-wrap">
                                <input
                                  type="text"
                                  value={nectarAuthor}
                                  onChange={(e) => setNectarAuthor(e.target.value)}
                                  placeholder={isBn ? "আপনার নাম" : "Your name"}
                                  className="px-2 py-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs flex-1 min-w-[120px] focus:outline-none"
                                />
                                <select
                                  value={nectarTag}
                                  onChange={(e) => setNectarTag(e.target.value)}
                                  className="px-2 py-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs"
                                >
                                  {QUICK_TAGS.map(t => (
                                    <option key={t} value={t}>{t}</option>
                                  ))}
                                </select>
                                <button
                                  onClick={() => handleAddNectarDrop(devotee.id)}
                                  className="px-2.5 py-1 rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-semibold cursor-pointer"
                                >
                                  {isBn ? "সংরক্ষণ" : "Save"}
                                </button>
                              </div>
                            </div>
                          )}

                          {devotee.nectarDrops && devotee.nectarDrops.length > 0 ? (
                            <div className="space-y-1.5 max-h-36 overflow-y-auto">
                              {devotee.nectarDrops.map((drop) => (
                                <div
                                  key={drop.id}
                                  className="p-2 rounded-lg bg-slate-50 dark:bg-slate-800/50 text-xs flex items-start justify-between gap-2"
                                >
                                  <div className="min-w-0">
                                    <p className="text-slate-700 dark:text-slate-200 leading-snug">{drop.text}</p>
                                    <span className="text-[10px] text-slate-400">
                                      — {drop.author} • {drop.date}
                                    </span>
                                  </div>
                                  {isAdminMode && (
                                    <button
                                      onClick={() => handleDeleteNectarDrop(devotee.id, drop.id)}
                                      className="text-slate-400 hover:text-rose-500 shrink-0 cursor-pointer"
                                    >
                                      <X size={12} />
                                    </button>
                                  )}
                                </div>
                              ))}
                            </div>
                          ) : (
                            <p className="text-[11px] text-slate-400">
                              {isBn ? "এখনো কোনো মন্তব্য নেই।" : "No notes yet."}
                            </p>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      {/* ================= SPIRITUAL LINEAGE DETAILED BIOGRAPHY MODAL ================= */}
      {selectedLineage && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/80 backdrop-blur-md overflow-y-auto">
          <div className="relative w-full max-w-4xl rounded-[32px] bg-white dark:bg-slate-900 border border-amber-500/40 shadow-2xl overflow-hidden my-8 animate-in fade-in zoom-in-95 duration-200">
            
            {/* Modal Header Banner */}
            <div className="relative p-6 sm:p-8 bg-gradient-to-r from-amber-950 via-slate-900 to-indigo-950 text-white border-b border-amber-500/30">
              <button
                onClick={() => setSelectedLineage(null)}
                className="absolute top-5 right-5 w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-all cursor-pointer"
              >
                <X size={18} />
              </button>

              <div className="flex flex-col sm:flex-row items-center sm:items-start gap-5">
                <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-full overflow-hidden border-3 border-amber-400 shadow-2xl ring-4 ring-amber-500/30 shrink-0 bg-slate-950">
                  <img src={selectedLineage.photo} alt={selectedLineage.name} className="w-full h-full object-cover object-top" />
                </div>

                <div className="text-center sm:text-left space-y-1.5 flex-1 min-w-0">
                  <span className="inline-block px-3 py-1 rounded-full bg-amber-500 text-slate-950 font-black text-xs font-mono uppercase tracking-wider shadow-md">
                    {isBn ? selectedLineage.roleBadgeBn : selectedLineage.roleBadge}
                  </span>
                  <h2 className="text-xl sm:text-2xl font-black font-serif text-amber-200 leading-tight">
                    {isBn ? selectedLineage.nameBn : selectedLineage.name}
                  </h2>
                  <p className="text-xs sm:text-sm font-bold text-amber-300/90">
                    {isBn ? selectedLineage.titleBn : selectedLineage.titleEn}
                  </p>
                  <p className="text-[11px] text-slate-300 font-mono">
                    {isBn ? selectedLineage.appearancePlaceBn : selectedLineage.appearancePlace} • {selectedLineage.appearanceDate}
                  </p>
                </div>
              </div>
            </div>

            {/* Modal Interactive Navigation Tabs */}
            <div className="flex items-center gap-1.5 p-2 bg-slate-100 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-700 overflow-x-auto text-xs font-bold">
              {[
                { id: "BIO", icon: BookOpen, labelEn: "Life & Bio", labelBn: "জীবনবৃত্তান্ত" },
                { id: "ACHIEVEMENTS", icon: Award, labelEn: "Key Achievements", labelBn: "প্রধান কীর্তি ও সেবা" },
                { id: "BOOKS", icon: Layers, labelEn: "Books & Courses", labelBn: "রচিত গ্রন্থাবলী" },
                { id: "QUOTES", icon: Quote, labelEn: "Divine Vani", labelBn: "অমৃতবাণী ও উপদেশ" },
                { id: "VOICE", icon: Building, labelEn: "VOICE Connection", labelBn: "ভয়েসে ভূমিকা" }
              ].map(t => {
                const IconComponent = t.icon;
                const isActive = lineageModalTab === t.id;
                return (
                  <button
                    key={t.id}
                    onClick={() => { triggerHaptic("selection"); setLineageModalTab(t.id as any); }}
                    className={`px-3.5 py-2 rounded-xl flex items-center gap-1.5 whitespace-nowrap transition-all cursor-pointer ${
                      isActive 
                        ? "bg-amber-500 text-slate-950 shadow-xs font-black" 
                        : "text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-700"
                    }`}
                  >
                    <IconComponent size={14} />
                    <span>{isBn ? t.labelBn : t.labelEn}</span>
                  </button>
                );
              })}
            </div>

            {/* Modal Tab Content Area */}
            <div className="p-6 sm:p-8 max-h-[60vh] overflow-y-auto space-y-6 text-sm">
              
              {/* TAB 1: BIO */}
              {lineageModalTab === "BIO" && (
                <div className="space-y-5 animate-in fade-in duration-150">
                  <div className="space-y-3">
                    <h3 className="text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
                      <BookOpen size={18} className="text-amber-500" />
                      <span>{isBn ? "মহিমাময় জীবন ও আত্মনিবেদন" : "Transcendental Life Journey & Surrender"}</span>
                    </h3>
                    <p className="text-slate-700 dark:text-slate-300 leading-relaxed text-justify sm:text-left text-sm sm:text-base font-serif">
                      {isBn ? selectedLineage.bioBn : selectedLineage.bioEn}
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                    <div className="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/20 space-y-1">
                      <span className="text-[10px] font-black uppercase text-amber-600 dark:text-amber-400 font-mono">
                        {isBn ? "দীক্ষাগুরু / আধ্যাত্মিক ধারা:" : "Spiritual Master & Lineage:"}
                      </span>
                      <p className="font-bold text-slate-900 dark:text-white text-xs">
                        {isBn ? selectedLineage.spiritualMasterBn : selectedLineage.spiritualMaster}
                      </p>
                    </div>

                    <div className="p-3.5 rounded-2xl bg-indigo-500/10 border border-indigo-500/20 space-y-1">
                      <span className="text-[10px] font-black uppercase text-indigo-600 dark:text-indigo-400 font-mono">
                        {isBn ? "আবির্ভাব ধাম ও কাল:" : "Appearance Place & Date:"}
                      </span>
                      <p className="font-bold text-slate-900 dark:text-white text-xs">
                        {isBn ? selectedLineage.appearancePlaceBn : selectedLineage.appearancePlace} ({selectedLineage.appearanceDate})
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 2: ACHIEVEMENTS */}
              {lineageModalTab === "ACHIEVEMENTS" && (
                <div className="space-y-4 animate-in fade-in duration-150">
                  <h3 className="text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
                    <Award size={18} className="text-amber-500" />
                    <span>{isBn ? "প্রধান অবদান ও ঐতিহাসিক কীর্তি" : "Major Contributions & Global Milestones"}</span>
                  </h3>
                  <div className="space-y-2.5">
                    {(isBn ? selectedLineage.keyAchievementsBn : selectedLineage.keyAchievementsEn).map((ach, i) => (
                      <div key={i} className="flex items-start gap-3 p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80">
                        <div className="w-6 h-6 rounded-full bg-amber-500 text-slate-950 font-black text-xs flex items-center justify-center shrink-0 mt-0.5">
                          {i + 1}
                        </div>
                        <p className="font-medium text-slate-800 dark:text-slate-200 leading-relaxed text-xs sm:text-sm">
                          {ach}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* TAB 3: BOOKS & COURSES */}
              {lineageModalTab === "BOOKS" && (
                <div className="space-y-4 animate-in fade-in duration-150">
                  <h3 className="text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
                    <Layers size={18} className="text-amber-500" />
                    <span>{isBn ? "রচিত প্রামাণ্য শাস্ত্রগ্রন্থ ও পাঠ্যক্রম" : "Authored Classical Literatures & Modules"}</span>
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {(isBn ? selectedLineage.notableBooksBn : selectedLineage.notableBooksEn).map((book, i) => (
                      <div key={i} className="flex items-center gap-3 p-3.5 rounded-2xl bg-amber-50/50 dark:bg-amber-950/20 border border-amber-200/80 dark:border-amber-900/40">
                        <BookOpen size={18} className="text-amber-600 dark:text-amber-400 shrink-0" />
                        <span className="font-bold text-slate-900 dark:text-white text-xs sm:text-sm">
                          {book}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* TAB 4: QUOTES */}
              {lineageModalTab === "QUOTES" && (
                <div className="space-y-4 animate-in fade-in duration-150">
                  <h3 className="text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
                    <Quote size={18} className="text-amber-500" />
                    <span>{isBn ? "দিব্য উপদেশ ও অমৃতবাণী" : "Transcendental Quotes & Vani"}</span>
                  </h3>
                  <div className="p-6 rounded-3xl bg-gradient-to-r from-amber-500/10 via-orange-500/5 to-indigo-500/10 border-2 border-amber-400/40 space-y-3">
                    <p className="italic font-serif text-base sm:text-lg text-slate-800 dark:text-slate-100 leading-relaxed">
                      "{isBn ? selectedLineage.quoteBn : selectedLineage.quoteEn}"
                    </p>
                    <div className="text-xs font-mono font-bold text-amber-600 dark:text-amber-400 text-right">
                      — {selectedLineage.quoteSource}
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 5: VOICE CONNECTION */}
              {lineageModalTab === "VOICE" && (
                <div className="space-y-4 animate-in fade-in duration-150">
                  <h3 className="text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
                    <Building size={18} className="text-amber-500" />
                    <span>{isBn ? "ভয়েস যুব আন্দোলনে দিব্য অবদান" : "Foundational Role in the VOICE Movement"}</span>
                  </h3>
                  <div className="p-5 rounded-3xl bg-indigo-50 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-900/50 space-y-2">
                    <p className="text-slate-800 dark:text-slate-200 text-sm sm:text-base leading-relaxed font-serif">
                      {isBn ? selectedLineage.voiceContributionBn : selectedLineage.voiceContributionEn}
                    </p>
                  </div>
                </div>
              )}

            </div>

            {/* Modal Footer */}
            <div className="p-4 sm:p-5 bg-slate-50 dark:bg-slate-800/90 border-t border-slate-200 dark:border-slate-700 flex items-center justify-between">
              <span className="text-xs text-slate-500 font-mono">
                Advaita VOICE • Spiritual Heritage
              </span>
              <button
                onClick={() => setSelectedLineage(null)}
                className="px-5 py-2 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 font-black text-xs cursor-pointer shadow-md hover:scale-105 active:scale-95 transition-all"
              >
                {isBn ? "বন্ধ করুন" : "Close"}
              </button>
            </div>

          </div>
        </div>
      )}

      {/* ================= EDIT DEVOTEES MODAL ================= */}
      {isEditModalOpen && editingDevotee && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs overflow-y-auto">
          <div className="relative w-full max-w-xl rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-2xl my-8 space-y-4 animate-in fade-in duration-150">
            
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <Edit3 size={18} className="text-amber-500" />
                <h3 className="font-black text-slate-900 dark:text-white text-base">
                  {isBn ? "ভক্ত প্রোফাইল সম্পাদনা" : "Edit Devotee Profile"}
                </h3>
              </div>
              <button onClick={() => setIsEditModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSaveEditDevotee} className="space-y-3 text-xs">
              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                  {isBn ? "নাম (অফিসিয়াল / ক্যাম্পাসের নাম)" : "Full Name"}
                </label>
                <input
                  type="text"
                  required
                  value={editingDevotee.name}
                  onChange={(e) => setEditingDevotee({...editingDevotee, name: e.target.value})}
                  className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 focus:outline-none font-bold"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                  {isBn ? "দীক্ষা / আধ্যাত্মিক নাম (যদি থাকে)" : "Spiritual / Initiated Name (If any)"}
                </label>
                <input
                  type="text"
                  value={editingDevotee.spiritualName || ""}
                  onChange={(e) => setEditingDevotee({...editingDevotee, spiritualName: e.target.value})}
                  className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 focus:outline-none text-amber-600 dark:text-amber-400 font-bold"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    {isBn ? "ফোন নম্বর" : "Phone Number"}
                  </label>
                  <input
                    type="tel"
                    required
                    value={editingDevotee.phone}
                    onChange={(e) => setEditingDevotee({...editingDevotee, phone: e.target.value})}
                    className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 focus:outline-none font-mono"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    {isBn ? "ইমেইল এড্রেস" : "Email Address"}
                  </label>
                  <input
                    type="email"
                    value={editingDevotee.gmail}
                    onChange={(e) => setEditingDevotee({...editingDevotee, gmail: e.target.value})}
                    className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 focus:outline-none font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    {isBn ? "জন্মদিন / আবির্ভাব তারিখ" : "Birthday Date"}
                  </label>
                  <input
                    type="date"
                    value={editingDevotee.birthday}
                    onChange={(e) => setEditingDevotee({...editingDevotee, birthday: e.target.value})}
                    className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 focus:outline-none font-mono"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    {isBn ? "রক্তের গ্রুপ" : "Blood Group"}
                  </label>
                  <select
                    value={editingDevotee.bloodGroup}
                    onChange={(e) => setEditingDevotee({...editingDevotee, bloodGroup: e.target.value})}
                    className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 focus:outline-none font-bold"
                  >
                    <option value="O+">O+</option>
                    <option value="A+">A+</option>
                    <option value="B+">B+</option>
                    <option value="AB+">AB+</option>
                    <option value="O-">O-</option>
                    <option value="A-">A-</option>
                    <option value="B-">B-</option>
                    <option value="AB-">AB-</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    {isBn ? "বিভাগ / বিষয়" : "Department"}
                  </label>
                  <input
                    type="text"
                    value={editingDevotee.department}
                    onChange={(e) => setEditingDevotee({...editingDevotee, department: e.target.value})}
                    className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    {isBn ? "নিজ জেলা / ঠিকানা" : "Home District / Address"}
                  </label>
                  <input
                    type="text"
                    value={editingDevotee.address}
                    onChange={(e) => setEditingDevotee({...editingDevotee, address: e.target.value})}
                    className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    {isBn ? "অভিভাবকের ফোন নম্বর" : "Guardian Number"}
                  </label>
                  <input
                    type="tel"
                    value={editingDevotee.guardianNumber || ""}
                    onChange={(e) => setEditingDevotee({...editingDevotee, guardianNumber: e.target.value})}
                    placeholder="e.g. 01712345678"
                    className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 focus:outline-none font-mono"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    {isBn ? "সেবা পদবি / দায়িত্ব ব্যাজ" : "Service Role Badge"}
                  </label>
                  <input
                    type="text"
                    value={editingDevotee.roleBadge || ""}
                    onChange={(e) => setEditingDevotee({...editingDevotee, roleBadge: e.target.value})}
                    placeholder="e.g. IYF Seva Member"
                    className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 focus:outline-none"
                  />
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsEditModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 font-bold text-slate-700 dark:text-slate-300 cursor-pointer"
                >
                  {isBn ? "বাতিল" : "Cancel"}
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 font-black shadow-md cursor-pointer flex items-center gap-1.5"
                >
                  <Save size={14} />
                  <span>{isBn ? "সংরক্ষণ করুন" : "Save Changes"}</span>
                </button>
              </div>

            </form>

          </div>
        </div>
      )}

      {/* ================= ADD NEW DEVOTEES MODAL ================= */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs overflow-y-auto">
          <div className="relative w-full max-w-xl rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-2xl my-8 space-y-4 animate-in fade-in duration-150">
            
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <Plus size={18} className="text-amber-500" />
                <h3 className="font-black text-slate-900 dark:text-white text-base">
                  {isBn ? "নতুন ভক্ত প্রোফাইল নিবন্ধন" : "Register New Devotee Profile"}
                </h3>
              </div>
              <button onClick={() => setIsAddModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleCreateDevotee} className="space-y-3 text-xs">
              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                  {isBn ? "নাম (অফিসিয়াল নাম) *" : "Full Official Name *"}
                </label>
                <input
                  type="text"
                  required
                  value={newDevotee.name}
                  onChange={(e) => setNewDevotee({...newDevotee, name: e.target.value})}
                  placeholder="e.g. Akash Paul"
                  className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 focus:outline-none font-bold"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                  {isBn ? "দীক্ষা / আধ্যাত্মিক নাম (যদি থাকে)" : "Spiritual Name (If any)"}
                </label>
                <input
                  type="text"
                  value={newDevotee.spiritualName}
                  onChange={(e) => setNewDevotee({...newDevotee, spiritualName: e.target.value})}
                  placeholder="e.g. Ananta Nimai Das"
                  className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 focus:outline-none text-amber-600 dark:text-amber-400 font-bold"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    {isBn ? "ফোন নম্বর *" : "Phone Number *"}
                  </label>
                  <input
                    type="tel"
                    required
                    value={newDevotee.phone}
                    onChange={(e) => setNewDevotee({...newDevotee, phone: e.target.value})}
                    placeholder="01XXXXXXXXX"
                    className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 focus:outline-none font-mono"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    {isBn ? "ইমেইল এড্রেস" : "Email Address"}
                  </label>
                  <input
                    type="email"
                    value={newDevotee.gmail}
                    onChange={(e) => setNewDevotee({...newDevotee, gmail: e.target.value})}
                    placeholder="example@gmail.com"
                    className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 focus:outline-none font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    {isBn ? "জন্মদিন / আবির্ভাব তারিখ" : "Birthday Date"}
                  </label>
                  <input
                    type="date"
                    value={newDevotee.birthday}
                    onChange={(e) => setNewDevotee({...newDevotee, birthday: e.target.value})}
                    className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 focus:outline-none font-mono"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    {isBn ? "রক্তের গ্রুপ" : "Blood Group"}
                  </label>
                  <select
                    value={newDevotee.bloodGroup}
                    onChange={(e) => setNewDevotee({...newDevotee, bloodGroup: e.target.value})}
                    className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 focus:outline-none font-bold"
                  >
                    <option value="O+">O+</option>
                    <option value="A+">A+</option>
                    <option value="B+">B+</option>
                    <option value="AB+">AB+</option>
                    <option value="O-">O-</option>
                    <option value="A-">A-</option>
                    <option value="B-">B-</option>
                    <option value="AB-">AB-</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    {isBn ? "বিভাগ / বিষয়" : "Department"}
                  </label>
                  <input
                    type="text"
                    value={newDevotee.department}
                    onChange={(e) => setNewDevotee({...newDevotee, department: e.target.value})}
                    placeholder="e.g. CSE / Sanskrit / Sociology"
                    className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    {isBn ? "নিজ জেলা / ঠিকানা" : "Home District / Address"}
                  </label>
                  <input
                    type="text"
                    value={newDevotee.address}
                    onChange={(e) => setNewDevotee({...newDevotee, address: e.target.value})}
                    placeholder="e.g. Feni / Chittagong"
                    className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 focus:outline-none"
                  />
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 font-bold text-slate-700 dark:text-slate-300 cursor-pointer"
                >
                  {isBn ? "বাতিল" : "Cancel"}
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 font-black shadow-md cursor-pointer flex items-center gap-1.5"
                >
                  <Check size={14} />
                  <span>{isBn ? "প্রোফাইল সংরক্ষণ করুন" : "Save Profile"}</span>
                </button>
              </div>

            </form>

          </div>
        </div>
      )}

    </div>
  );
}
