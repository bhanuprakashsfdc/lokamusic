import React from 'react';
import { useLoka } from '../context/LokaContext';
import { AUDIO_DEVICES } from '../data/catalog';
import { MaterialIcon } from './MaterialIcon';

interface DevicePickerModalProps {
  open: boolean;
  onClose: () => void;
}

export const DevicePickerModal: React.FC<DevicePickerModalProps> = ({ open, onClose }) => {
  const { activeDevice, setActiveDevice, showToast } = useLoka();

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Connect to a device"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-2xl bg-surface border border-white/10 p-6 flex flex-col gap-4 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-headline text-[20px] font-semibold text-text-primary">
              Connect Output Device
            </h2>
            <p className="font-caption text-[13px] text-text-secondary">
              Stream 24-bit Lossless Spatial Audio
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close device picker"
            className="w-10 h-10 rounded-full bg-elevated flex items-center justify-center text-text-secondary hover:text-text-primary"
          >
            <MaterialIcon name="close" className="text-[20px]" />
          </button>
        </div>

        <div className="flex flex-col gap-2">
          {AUDIO_DEVICES.map((device) => {
            const selected = activeDevice.id === device.id;
            return (
              <button
                key={device.id}
                type="button"
                onClick={() => {
                  setActiveDevice(device);
                  showToast(`Switched output to ${device.name}`);
                  onClose();
                }}
                className={`flex items-center justify-between p-3 rounded-xl border transition-colors text-left min-h-[56px] ${
                  selected
                    ? 'bg-brand-primary/15 border-brand-primary/50 text-brand-primary'
                    : 'bg-elevated/60 border-white/10 text-text-primary hover:bg-elevated'
                }`}
              >
                <div className="flex items-center gap-3">
                  <MaterialIcon name={device.icon} className="text-[22px]" />
                  <div>
                    <p className="font-label text-[14px] font-semibold">{device.name}</p>
                    <p className="font-caption text-[12px] text-text-secondary">
                      {device.protocol}
                    </p>
                  </div>
                </div>
                {selected && (
                  <span className="font-caption text-[12px] font-semibold text-success">
                    Connected
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
