// Replace with your TMDb API key
const TMDB_API_KEY = 'YOUR_TMDB_API_KEY';
const TMDB_BASE = 'https://api.themoviedb.org/3';
const IMG_BASE = 'https://image.tmdb.org/t/p/w500';

const catalog = document.getElementById('catalog');
const searchInput = document.getElementById('searchInput');
const modal = document.getElementById('modal');
const modalBody = document.getElementById('modalBody');
const closeModal = document.getElementById('closeModal');

// Simple favorites in localStorage
const FAV_KEY = 'movie-favorites';
function getFavorites() {
  try { return JSON.parse(localStorage.getItem(FAV_KEY) || '[]'); } catch { return []; }
}
function setFavorites(list) {
  localStorage.setItem(FAV_KEY, JSON.stringify(list));
}

function isFav(id) {
  return getFavorites().includes(id);
}
function toggleFav(id) {
  const list = getFavorites();
  const idx = list.indexOf(id);
  if (idx >= 0) list.splice(idx, 1);
  else list.push(id);
  setFavorites(list);
  renderAll(); // refresh to reflect changes
}

// Create a movie card element
function createCard(movie) {
  const card = document.createElement('div');
  card.className = 'card';
  card.setAttribute('data-id', movie.id);

  const poster = document.createElement('div');
  poster.className = 'poster';
  if (movie.poster_path) {
    const img = document.createElement('img');
    img.src = IMG_BASE + movie.poster_path;
    img.alt = movie.title;
    poster.appendChild(img);
  } else {
    poster.textContent = 'No image';
  }

  const title = document.createElement('p');
  title.className = 'title';
  title.textContent = movie.title;

  const year = document.createElement('p');
  year.className = 'meta';
  year.textContent = movie.release_date ? movie.release_date.substring(0,4) : 'Year n/a';

  const actions = document.createElement('div');
  actions.className = 'actions';
  const favBtn = document.createElement('button');
  favBtn.className = 'btn fav' + (isFav(movie.id) ? ' active' : '');
  favBtn.textContent = isFav(movie.id) ? 'In Favorites' : 'Add to Favorites';
  favBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    toggleFav(movie.id);
  });

  actions.appendChild(favBtn);

  card.appendChild(poster);
  card.appendChild(title);
  card.appendChild(year);
  card.appendChild(actions);

  card.addEventListener('click', () => openDetails(movie.id));

  return card;
}

// Open details modal
async function openDetails(id) {
  try {
    // fetch movie details
    const detailRes = await fetch(`${TMDB_BASE}/movie/${id}?api_key=${TMDB_API_KEY}&language=en-US`);
    const detail = await detailRes.json();

    // fetch videos (trailer)
    const videoRes = await fetch(`${TMDB_BASE}/movie/${id}/videos?api_key=${TMDB_API_KEY}&language=en-US`);
    const videoData = await videoRes.json();
    const trailer = (videoData.results || []).find(v => v.site === 'YouTube' && v.type === 'Trailer');

    // Build modal content
    modalBody.innerHTML = `
      <div>
        <h2 class="modal-title">${detail.title} (${detail.release_date?.substring(0,4) || 'N/A'})</h2>
        <p class="genre">${(detail.genres || []).slice(0,4).map(g => g.name).join(', ')}</p>
        <p>${detail.overview || ''}</p>
        ${trailer ? `<p><a href="https://www.youtube.com/watch?v=${trailer.key}" target="_blank" rel="noopener">Watch Trailer</a></p>` : ''}
      </div>
      <div class="poster" aria-label="Poster">
        ${detail.poster_path ? `<img src="${IMG_BASE}${detail.poster_path}" alt="${detail.title} poster" style="width:100%; height:100%; object-fit:cover; border-radius:6px;">` : 'No image'}
      </div>
    `;
    modal.setAttribute('aria-hidden', 'false');
  } catch (err) {
    console.error(err);
  }
}

// Close modal
closeModal.addEventListener('click', () => {
  modal.setAttribute('aria-hidden', 'true');
});
modal.addEventListener('click', (e) => {
  if (e.target === modal) modal.setAttribute('aria-hidden', 'true');
});

// Fetch initial popular movies
async function fetchPopular() {
  const res = await fetch(`${TMDB_BASE}/movie/popular?api_key=${TMDB_API_KEY}&language=en-US&page=1`);
  const data = await res.json();
  return data.results || [];
}

// Search
async function searchMovies(query) {
  if (!query) return [];
  const res = await fetch(`${TMDB_BASE}/search/movie?api_key=${TMDB_API_KEY}&language=en-US&query=${encodeURIComponent(query)}&page=1&include_adult=false`);
  const data = await res.json();
  return data.results || [];
}

// Render all cards from a list
function renderList(list) {
  catalog.innerHTML = '';
  if (!list.length) {
    catalog.innerHTML = '<p style="color:var(--muted); padding:20px;">No results found.</p>';
    return;
  }
  list.forEach(m => catalog.appendChild(createCard(m)));
}

// Helper to re-render favorites or current view
async function renderAll() {
  // For simplicity, show a combined view: favorites + a few popular items, with favorites at top
  const favIds = new Set(getFavorites());
  const popular = await fetchPopular();
  const merged = [];

  // Add favorites first (pull details from popular data if needed)
  for (const f of popular) {
    if (favIds.has(f.id)) merged.push(f);
  }
  // Then add rest of popular (avoid duplicates)
  for (const p of popular) {
    if (!merged.find(m => m.id === p.id)) merged.push(p);
  }

  renderList(merged);
}

// Init
(async function init() {
  // Load initial data
  const initial = await fetchPopular();
  renderList(initial);
  // Add global search
  document.getElementById('searchBtn').addEventListener('click', async () => {
    const q = searchInput.value.trim();
    const results = await searchMovies(q);
    renderList(results);
  });
  searchInput.addEventListener('keypress', async (e) => {
    if (e.key === 'Enter') {
      const q = searchInput.value.trim();
      const results = await searchMovies(q);
      renderList(results);
    }
  });

  // Optional: auto-refresh favorites indicator after load
  renderAll();
})();
