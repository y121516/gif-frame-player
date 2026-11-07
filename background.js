function openPlayer(source = '') {
  const page = new URL(chrome.runtime.getURL('player.html'));
  if (/^(https?:|data:image\/gif[;,])/i.test(source)) page.hash = encodeURIComponent(source);
  chrome.tabs.create({url: page.href});
}
chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({id: 'inspect', title: 'GIF をコマ送りで開く', contexts: ['image']});
});
chrome.contextMenus.onClicked.addListener(info => {
  if (info.menuItemId === 'inspect') openPlayer(info.srcUrl);
});
chrome.action.onClicked.addListener(tab => {
  openPlayer(/\.gif(?:[?#]|$)/i.test(tab.url || '') ? tab.url : '');
});
