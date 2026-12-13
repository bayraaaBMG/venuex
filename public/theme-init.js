// Хуудас зурагдахаас өмнө горимыг тогтоож, анивчихаас сэргийлнэ. CSP-ийн улмаас тусдаа файл.
try {
  var saved = localStorage.getItem('venuex:theme')
  document.documentElement.dataset.theme =
    saved === 'light' || saved === 'dark' ? saved : matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
} catch {
  document.documentElement.dataset.theme = 'light'
}
