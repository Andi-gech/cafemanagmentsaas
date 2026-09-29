"use client";

import { useState, useEffect } from "react";
import { X, CheckCircle, Store, Zap, LayoutGrid } from "lucide-react";

export default function TutorialModal() {
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    const hasSeen = localStorage.getItem("hasSeenWebTutorial");
    if (!hasSeen) {
      // Delay slightly for better UX on first load
      const timer = setTimeout(() => setIsOpen(true), 1500);
      return () => clearTimeout(timer);
    }
  }, []);

  const handleClose = () => {
    localStorage.setItem("hasSeenWebTutorial", "true");
    setIsOpen(false);
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-in fade-in duration-300">
      <div className="bg-white dark:bg-gray-900 rounded-2xl max-w-md w-full p-6 shadow-2xl relative">
        <button
          onClick={handleClose}
          className="absolute top-4 right-4 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"
        >
          <X size={20} />
        </button>

        <div className="text-center mb-6">
          <div className="w-16 h-16 bg-blue-100 dark:bg-blue-900/40 text-blue-600 rounded-full flex items-center justify-center mx-auto mb-4">
            <Zap size={32} />
          </div>
          <h2 className="text-2xl font-bold text-gray-900 dark:text-white">Welcome to GebetaLink!</h2>
          <p className="text-gray-500 dark:text-gray-400 mt-2">
            Let's get you set up to manage your business effortlessly.
          </p>
        </div>

        <div className="space-y-4 mb-8">
          <div className="flex items-start gap-4">
            <div className="p-2 bg-gray-100 dark:bg-gray-800 rounded-lg shrink-0">
              <Store className="text-blue-600 dark:text-blue-400" size={20} />
            </div>
            <div>
              <h4 className="font-semibold text-gray-900 dark:text-gray-100">Set Up Your Menu</h4>
              <p className="text-sm text-gray-500">Go to the Menu section to add your items. Changes sync instantly.</p>
            </div>
          </div>
          <div className="flex items-start gap-4">
            <div className="p-2 bg-gray-100 dark:bg-gray-800 rounded-lg shrink-0">
              <LayoutGrid className="text-blue-600 dark:text-blue-400" size={20} />
            </div>
            <div>
              <h4 className="font-semibold text-gray-900 dark:text-gray-100">Organize Tables</h4>
              <p className="text-sm text-gray-500">Use the Tables map to generate QR codes so guests can order.</p>
            </div>
          </div>
          <div className="flex items-start gap-4">
            <div className="p-2 bg-gray-100 dark:bg-gray-800 rounded-lg shrink-0">
              <CheckCircle className="text-blue-600 dark:text-blue-400" size={20} />
            </div>
            <div>
              <h4 className="font-semibold text-gray-900 dark:text-gray-100">Connect the Mobile App</h4>
              <p className="text-sm text-gray-500">Create staff PINs in Organization settings to log into the mobile POS.</p>
            </div>
          </div>
        </div>

        <button
          onClick={handleClose}
          className="w-full bg-blue-600 hover:bg-blue-700 text-white font-semibold py-3 px-4 rounded-xl transition-colors"
        >
          Let's Get Started
        </button>
      </div>
    </div>
  );
}
