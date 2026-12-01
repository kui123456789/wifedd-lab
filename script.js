(() => {
  const buttons = [...document.querySelectorAll('.filter')];
  const rows = [...document.querySelectorAll('.project-row')];
  const search = document.getElementById('project-search');
  const count = document.getElementById('result-count');
  const list = document.getElementById('project-list');
  const empty = document.getElementById('empty-state');
  let category = 'all';

  function update() {
    const query = search.value.trim().toLocaleLowerCase();
    let visible = 0;
    for (const row of rows) {
      const matches = (category === 'all' || row.dataset.category === category) &&
        (!query || (row.dataset.search + ' ' + row.textContent).toLocaleLowerCase().includes(query));
      row.hidden = !matches;
      if (matches) visible++;
    }
    count.textContent = `${visible} 个公开项目`;
    list.hidden = visible === 0;
    empty.hidden = visible !== 0;
  }

  function choose(value) {
    category = value;
    for (const button of buttons) {
      const selected = button.dataset.filter === value;
      button.classList.toggle('selected', selected);
      button.setAttribute('aria-pressed', String(selected));
    }
    update();
  }

  for (const button of buttons) button.addEventListener('click', () => choose(button.dataset.filter));
  search.addEventListener('input', update);
  document.getElementById('reset-filters').addEventListener('click', () => {
    search.value = '';
    choose('all');
    search.focus();
  });
  update();
})();
