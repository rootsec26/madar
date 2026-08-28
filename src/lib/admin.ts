const ADMIN_USERNAMES = ["rootsec26", "admin"];

export const isLocalhost = (): boolean => {
  if (typeof window === "undefined") return false;
  return (
    window.location.hostname === "localhost" ||
    window.location.hostname === "127.0.0.1"
  );
};

export const isLocalAdmin = (username: string): boolean => {
  return isLocalhost() && ADMIN_USERNAMES.includes(username.toLowerCase());
};

export const getAdminStatus = (username: string) => {
  const admin = isLocalAdmin(username);
  return {
    isAdmin: admin,
    isLocalhost: isLocalhost(),
    username,
  };
};
