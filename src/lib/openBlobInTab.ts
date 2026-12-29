/** Open a tab during the click, then load a file that needs an authenticated fetch. */
export async function openBlobInTab(fetchBlob: () => Promise<Blob>): Promise<void> {
  const tab = window.open("", "_blank");
  if (tab) {
    try {
      tab.opener = null;
      tab.document.title = "Loading file";
      tab.document.body.textContent = "Loading file…";
      tab.document.body.style.fontFamily = "system-ui, sans-serif";
      tab.document.body.style.padding = "24px";
      tab.document.body.style.color = "#334155";
    } catch {
      // The file can still open if the loading message cannot be shown.
    }
  }

  let url: string | null = null;
  try {
    const blob = await fetchBlob();
    if (tab?.closed) return;
    url = URL.createObjectURL(blob);
    if (tab) {
      tab.location.replace(url);
    } else {
      window.location.assign(url);
    }
  } catch (error) {
    if (url) URL.revokeObjectURL(url);
    if (tab && !tab.closed) tab.close();
    throw error;
  }

  const openedUrl = url;
  window.setTimeout(() => URL.revokeObjectURL(openedUrl), 60_000);
}
