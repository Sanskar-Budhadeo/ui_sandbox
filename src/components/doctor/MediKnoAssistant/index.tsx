import React, { useState } from 'react';
import { FloatingChatButton } from './FloatingChatButton';
import { ChatDrawer } from './ChatDrawer';
import { useMediKnoChat } from './useMediKnoChat';

export const MediKnoAssistant: React.FC = () => {
  const [isOpen, setIsOpen] = useState(false);
  const { messages, isLoading, sendMessage, clearConversation } = useMediKnoChat();

  return (
    <>
      <FloatingChatButton onClick={() => setIsOpen(true)} isOpen={isOpen} />
      <ChatDrawer
        isOpen={isOpen}
        onClose={() => setIsOpen(false)}
        messages={messages}
        onSendMessage={sendMessage}
        onClearConversation={clearConversation}
        isLoading={isLoading}
      />
    </>
  );
};
