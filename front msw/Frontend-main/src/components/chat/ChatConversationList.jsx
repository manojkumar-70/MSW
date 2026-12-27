import PropTypes from "prop-types";

import { useState, useContext, useEffect } from "react";

import ChatContext from "../../context/ChatContext";
// @mui
import { List, Typography } from "@mui/material";

import ChatConversationItem from "./ChatConversationItem";


// ----------------------------------------------------------------------

ChatConversationList.propTypes = {
  conversations: PropTypes.arrayOf(PropTypes.object),
  isOpenSidebar: PropTypes.bool,
  activeConversationId: PropTypes.string,
  sx: PropTypes.object,
};

export default function ChatConversationList({
  conversations = [],
  isOpenSidebar,
  activeConversationId,
  sx,
  ...other
}) {

  const [selectedConversationId, setSelectedConversationId] = useState(null);

  const { joinChat } = useContext(ChatContext);

  useEffect(() => {
    if (!conversations.length || conversations.some(c => c._id === selectedConversationId)) return;
    const selected = conversations.find(c => c._id === activeConversationId) || conversations[0];
    setSelectedConversationId(selected._id);
    joinChat(selected);
  }, [conversations, activeConversationId, selectedConversationId, joinChat]);

  const handleSelectConversation = conversation => {
    setSelectedConversationId(conversation._id);
    joinChat(conversation);
  };

  if (!conversations.length) return <Typography sx={{ p: 2 }}>No conversations yet.</Typography>;

  return (
    <List disablePadding sx={sx} {...other}>
      {conversations.map((conversation) => (
        <ChatConversationItem
          key={conversation._id}
          isOpenSidebar={isOpenSidebar}
          conversation={conversation}
          isSelected={selectedConversationId === conversation._id}
          onSelectConversation={() => handleSelectConversation(conversation)}
        />
      ))}
    </List>
  );
}
