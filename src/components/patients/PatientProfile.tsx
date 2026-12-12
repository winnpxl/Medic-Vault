import React from 'react';
import { CaretLeft as ChevronLeft, MagnifyingGlass as Search, SquaresFour as LayoutDashboard, FileText } from '@phosphor-icons/react';
import { Patient } from '../../types';
import { STATUS_COLORS } from '../../constants';

interface PatientProfileProps {
  patient: Patient;
  onBack: () => void;
}

export function PatientProfile({ patient, onBack }: PatientProfileProps) {
  return (
    <div className="workspace-page flex-1 p-4 lg:p-8 space-y-6 lg:space-y-8">
      <div className="space-y-4">
        <button
          onClick={onBack}
          className="flex items-center gap-1 text-gray-500 hover:text-white text-sm transition-colors"
        >
          <ChevronLeft className="w-4 h-4" /> Back to patients
        </button>

        <div className="flex flex-col md:flex-row gap-8 items-start">
          <div className="w-24 h-24 md:w-32 md:h-32 rounded-2xl overflow-hidden shrink-0 border border-white/10 shadow-xl">
            <img
              src={`https://picsum.photos/seed/${patient.id}/400/400`}
              alt={patient.name}
              className="w-full h-full object-cover"
              referrerPolicy="no-referrer"
            />
          </div>

          <div className="flex-1 grid grid-cols-1 md:grid-cols-3 gap-8 w-full">
            <div className="space-y-1">
              <p className="text-xs text-gray-500 font-medium uppercase tracking-wider">Name</p>
              <h2 className="text-2xl font-bold">{patient.name}</h2>
              <div className="pt-2">
                <span
                  className={`px-3 py-1 rounded-full text-xs font-bold border ${
                    STATUS_COLORS[patient.status] ||
                    'bg-gray-500/10 text-gray-500 border-gray-500/20'
                  }`}
                >
                  {patient.status}
                </span>
              </div>
            </div>

            <div className="space-y-1">
              <p className="text-xs text-gray-500 font-medium uppercase tracking-wider">
                Patient ID
              </p>
              <p className="text-lg font-mono font-bold text-white">{patient.id}</p>
              <div className="pt-4 space-y-1">
                <p className="text-xs text-gray-500 font-medium uppercase tracking-wider">
                  Department
                </p>
                <p className="text-sm font-semibold">{patient.department}</p>
              </div>
            </div>

            <div className="space-y-1">
              <p className="text-xs text-gray-500 font-medium uppercase tracking-wider">Age</p>
              <p className="text-lg font-bold text-white">{patient.age}</p>
              <div className="pt-4 space-y-1">
                <p className="text-xs text-gray-500 font-medium uppercase tracking-wider">
                  Last updated
                </p>
                <p className="text-sm font-semibold">{patient.lastUpdated}</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      <section className="glass-card p-6">
        <h3 className="text-lg font-semibold">Medical files</h3>
        <p className="mt-2 text-sm text-gray-400">File browsing for this patient is not connected yet. No verified files are available to display.</p>
      </section>
    </div>
  );
}
