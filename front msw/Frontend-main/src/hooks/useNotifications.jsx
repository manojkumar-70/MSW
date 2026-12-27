import { useContext, useState, useEffect } from "react";
import { AuthContext } from "../context/AuthContext";
import api from "../utils/axios";

export function useUnreadNotifications() {
  const { user } = useContext(AuthContext);
  const id = user?._id;
  const [unreadNotifications, setUnread] = useState([]);
  const [error, setError] = useState("");
  const [revision, setRevision] = useState(0);
  const refresh = () => setRevision(v => v + 1);

  useEffect(() => {
    setUnread([]);
    setError("");
    if (!id) return;
    const controller = new AbortController();
    const { signal } = controller;
    api.get(`/notifications/${id}?unread=true`, { signal }).then(({ data }) => {
      if (!signal.aborted) setUnread(data.notifications || []);
    }).catch(() => {
      if (!signal.aborted) setError("Could not load notifications.");
    });
    return () => controller.abort();
  }, [id, revision]);

  const markAllAsRead = async () => {
    try {
      await api.patch("/notifications/read");
      refresh();
    } catch {
      setError("Could not update notifications.");
    }
  };

  return { unreadNotifications, markAllAsRead, error, refresh };
}

export default useUnreadNotifications;
