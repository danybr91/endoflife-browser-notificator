async function request(path) {
  const response = await fetch(`https://endoflife.date/api/v1/${path}`, { cache: 'no-store' });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const data = await response.json();
  return data.result;
}
