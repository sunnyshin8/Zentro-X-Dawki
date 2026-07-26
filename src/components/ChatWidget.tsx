'use client';

import { useState } from 'react';
import ChatInterface from './ChatInterface';
import SmartToyIcon from '@mui/icons-material/SmartToy';
import CloseIcon from '@mui/icons-material/Close';
import { motion, AnimatePresence } from 'framer-motion';

export default function ChatWidget() {
    const [isOpen, setIsOpen] = useState(false);

    return (
        <div className="fixed bottom-6 right-6 z-[9999] flex flex-col items-end">
            <AnimatePresence>
                {isOpen && (
                    <motion.div
                        initial={{ opacity: 0, scale: 0.8, y: 20 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.8, y: 20 }}
                        className="mb-4"
                    >
                        <ChatInterface />
                    </motion.div>
                )}
            </AnimatePresence>

            <motion.button
                onClick={() => setIsOpen(!isOpen)}
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                className="bg-gradient-to-r from-blue-600 to-cyan-500 px-6 py-4 rounded-full shadow-2xl text-white flex items-center justify-center hover:shadow-cyan-500/50 transition-all border-2 border-white/20"
            >
                {isOpen ? (
                    <CloseIcon />
                ) : (
                    <>
                        <SmartToyIcon className="mr-2 animate-pulse" />
                        <span className="font-bold text-lg">AI Chat</span>
                    </>
                )}
            </motion.button>
        </div>
    );
}
