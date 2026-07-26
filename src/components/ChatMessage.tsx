import type { AppointmentSlot, Message } from './ChatInterface';
import { motion } from 'framer-motion';

function slotLabel(slot: AppointmentSlot) {
  const date = new Intl.DateTimeFormat('en-IN', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' })
    .format(new Date(`${slot.date}T00:00:00Z`));
  const [hours, minutes] = slot.time.split(':').map(Number);
  return `${date}, ${hours % 12 || 12}:${String(minutes).padStart(2, '0')} ${hours >= 12 ? 'PM' : 'AM'}`;
}

export default function ChatMessage({
  message,
  onBookAppointment,
  bookingDisabled,
}: {
  message: Message;
  onBookAppointment?: (slot: AppointmentSlot) => void;
  bookingDisabled?: boolean;
}) {
  const isAssistant = message.sender === 'assistant';

  return (
    <motion.div
      initial={{ opacity: 0, y: 10, scale: 0.95 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      className={`flex items-end space-x-2 ${isAssistant ? 'justify-start' : 'justify-end'}`}
    >
      {isAssistant && (
        <div className="flex-shrink-0">
          <div className="w-8 h-8 rounded-full border border-blue-200 bg-blue-50 flex items-center justify-center shadow-sm">
            <svg className="w-5 h-5 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2"
                d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
            </svg>
          </div>
        </div>
      )}
      <div
        className={`max-w-[75%] px-4 py-3 border shadow-sm ${isAssistant
          ? 'bg-white border-gray-100 text-gray-800 rounded-tr-2xl rounded-br-2xl rounded-bl-2xl'
          : 'bg-gradient-to-r from-blue-600 to-cyan-500 border-transparent text-white rounded-tl-2xl rounded-bl-2xl rounded-br-2xl'
          }`}
      >
        <p className="text-sm leading-relaxed whitespace-pre-wrap font-sans">{message.text}</p>
        {message.appointmentSlots && onBookAppointment && (
          <div className="mt-3 space-y-2">
            {message.appointmentSlots.map((slot) => (
              <button
                key={`${slot.clinician}-${slot.date}-${slot.time}`}
                type="button"
                disabled={bookingDisabled}
                onClick={() => onBookAppointment(slot)}
                className="w-full rounded-xl border border-blue-200 bg-blue-50 px-3 py-2 text-left text-xs text-blue-950 transition hover:border-blue-400 hover:bg-blue-100 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <span className="block font-semibold">{slot.clinician} · {slot.department}</span>
                <span className="mt-0.5 block text-blue-700">{slotLabel(slot)} · {slot.location}</span>
                <span className="mt-1 block font-semibold text-blue-600">Book this time</span>
              </button>
            ))}
          </div>
        )}
        <p className={`text-xs mt-1 font-sans opacity-70 ${isAssistant ? 'text-gray-500' : 'text-blue-100'}`}>
          {message.timestamp.toLocaleTimeString()}
        </p>
      </div>
      {!isAssistant && (
        <div className="flex-shrink-0">
          <div className="w-8 h-8 rounded-full border border-cyan-200 bg-cyan-50 flex items-center justify-center shadow-sm">
            <svg className="w-5 h-5 text-cyan-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2"
                d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
            </svg>
          </div>
        </div>
      )}
    </motion.div>
  );
}
