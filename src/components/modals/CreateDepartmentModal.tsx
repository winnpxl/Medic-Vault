import { DropdownField } from '../common/DropdownField';
import React, { useState } from 'react';

export function CreateDepartmentModalContent() {
  const [allowCrossDepartment, setAllowCrossDepartment] = useState(false);
  const [allowExternalSharing, setAllowExternalSharing] = useState(false);
  const [enableEmergencyOverride, setEnableEmergencyOverride] = useState(true);
  const [requireFileMetadata, setRequireFileMetadata] = useState(true);

  return (
    <div className="space-y-8">
      <section className="space-y-4">
        <p className="text-[10px] uppercase tracking-widest text-gray-500 font-bold">
          Section 1: Department Identity
        </p>
        <div className="space-y-4">
          <input type="text" className="input-field" placeholder="Department Name" />
          <div className="grid grid-cols-2 gap-4">
            <input type="text" className="input-field" placeholder="Department Code" />
            <DropdownField className="input-field">
              <option>Clinical</option>
              <option>Diagnostic</option>
              <option>Surgical</option>
              <option>Administrative</option>
              <option>Support Services</option>
            </DropdownField>
          </div>
        </div>
      </section>

      <section className="space-y-4">
        <p className="text-[10px] uppercase tracking-widest text-gray-500 font-bold">
          Section 2: Department Head & Ownership
        </p>
        <div className="space-y-4">
          <input
            type="text"
            className="input-field"
            placeholder="Assign Department Head (Search User)"
          />
          <input type="text" className="input-field" placeholder="Backup Supervisor (Optional)" />
          <input type="email" className="input-field" placeholder="Primary Contact Email" />
        </div>
      </section>

      <section className="space-y-4">
        <p className="text-[10px] uppercase tracking-widest text-gray-500 font-bold">
          Section 3: Access & Permission Defaults
        </p>
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium">Allow Cross-Department Access</span>
            <button
              onClick={() => setAllowCrossDepartment(!allowCrossDepartment)}
              className={`w-10 h-5 rounded-full relative cursor-pointer transition-colors ${
                allowCrossDepartment ? 'bg-orange-primary' : 'bg-white/10'
              }`}
            >
              <div
                className={`absolute top-1 w-3 h-3 rounded-full bg-white transition-transform ${
                  allowCrossDepartment ? 'left-6' : 'left-1'
                }`}
              />
            </button>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium">Allow External Sharing by Default</span>
            <button
              onClick={() => setAllowExternalSharing(!allowExternalSharing)}
              className={`w-10 h-5 rounded-full relative cursor-pointer transition-colors ${
                allowExternalSharing ? 'bg-orange-primary' : 'bg-white/10'
              }`}
            >
              <div
                className={`absolute top-1 w-3 h-3 rounded-full bg-white transition-transform ${
                  allowExternalSharing ? 'left-6' : 'left-1'
                }`}
              />
            </button>
          </div>
        </div>
      </section>

      <section className="space-y-4">
        <p className="text-[10px] uppercase tracking-widest text-gray-500 font-bold">
          Section 4: Operational Settings
        </p>
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium">Enable Emergency Override</span>
            <button
              onClick={() => setEnableEmergencyOverride(!enableEmergencyOverride)}
              className={`w-10 h-5 rounded-full relative cursor-pointer transition-colors ${
                enableEmergencyOverride ? 'bg-orange-primary' : 'bg-white/10'
              }`}
            >
              <div
                className={`absolute top-1 w-3 h-3 rounded-full bg-white transition-transform ${
                  enableEmergencyOverride ? 'left-6' : 'left-1'
                }`}
              />
            </button>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium">Require File Metadata Before Upload</span>
            <button
              onClick={() => setRequireFileMetadata(!requireFileMetadata)}
              className={`w-10 h-5 rounded-full relative cursor-pointer transition-colors ${
                requireFileMetadata ? 'bg-orange-primary' : 'bg-white/10'
              }`}
            >
              <div
                className={`absolute top-1 w-3 h-3 rounded-full bg-white transition-transform ${
                  requireFileMetadata ? 'left-6' : 'left-1'
                }`}
              />
            </button>
          </div>
        </div>
      </section>

      <section className="space-y-4">
        <p className="text-[10px] uppercase tracking-widest text-gray-500 font-bold">
          Section 6: Status
        </p>
        <DropdownField className="input-field">
          <option>Active</option>
          <option>Inactive</option>
          <option>Under Setup</option>
        </DropdownField>
      </section>

      <div className="pt-6 flex gap-3">
        <button className="btn-secondary flex-1 justify-center">Cancel</button>
        <button className="btn-primary flex-1 justify-center">
          <span className="hidden md:inline">Create Department</span>
          <span className="md:hidden">Create</span>
        </button>
      </div>
    </div>
  );
}
