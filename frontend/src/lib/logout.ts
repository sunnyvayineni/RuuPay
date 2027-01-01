/** A full load also clears the data of this account from the page */
export async function logout(page = '/login') {
  await fetch('/api/auth/logout', { method: 'POST' }).catch(() => {});
  window.location.assign(page);
}
