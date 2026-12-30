const byId = id => document.getElementById(id);
const picker = byId('pick');
const preview = byId('map');
const sliders = ['width','height','gap','assist'].map(byId);
const saveKey = 'moonroll-course-v1';
let course = structuredClone(starter);
let selected = 0;
let scale;

try {
  const saved = JSON.parse(localStorage.getItem(saveKey));
  if (saved && Array.isArray(saved.roofs) && saved.roofs.length >= 2 && saved.roofs.length <= 20 &&
      saved.roofs.every(roof => Array.isArray(roof) && roof.length === 3 &&
        [...roof,saved.assist].every((n,i) => Number.isInteger(n) && n >= +sliders[i].min && n <= +sliders[i].max))) {
    course = saved;
  }
} catch {
  byId('saved').textContent = 'Storage unavailable. Changes last this session.';
}

function refresh() {
  const roofs = layout(course);
  picker.replaceChildren(...roofs.map((_,i) => new Option(i+1,i)));
  picker.value = selected;
  byId('remove').disabled = roofs.length <= 2;
  byId('add').disabled = roofs.length >= 20;
  sliders.forEach((slider,i) => {
    slider.value = i === 3 ? course.assist : course.roofs[selected][i];
    slider.previousElementSibling.value = slider.value + (i === 3 ? '%' : ' px');
    slider.disabled = i === 2 && selected === 0;
  });
  const pen = preview.getContext('2d');
  pen.clearRect(0,0,600,94);
  scale = 580 / roofs.at(-1).right;
  roofs.forEach(({left,right,top},i) => {
    const x = 10 + left * scale;
    const y = top - 112;
    const width = (right-left) * scale;
    pen.fillStyle = selected === i ? '#dd4889' : '#58468d';
    pen.fillRect(x,y,width-1,94-y);
    pen.fillStyle = selected === i ? '#ffdb63' : '#d7baff';
    pen.fillRect(x,y,width-1,4);
    pen.font = 'bold 14px monospace';
    pen.fillText(i+1,x+3,y-6);
  });
  pen.fillStyle = '#fff';
  pen.fillText('⚑',575,roofs.at(-1).top-118);
}

function saveCourse() {
  try {
    localStorage.setItem(saveKey,JSON.stringify(course));
    byId('saved').textContent = 'Saved in this browser';
  } catch {
    byId('saved').textContent = 'Session only. Browser storage unavailable.';
  }
  refresh();
}

function showBuilder(open) {
  if (!open) {
    restartGame(course);
    editing = false;
  } else editing = true;
  for (const selector of ['#stage','footer','#build','#hint']) {
    document.querySelector(selector).hidden = open;
  }
  byId('builder').hidden = !open;
  if (open) refresh();

}

byId('build').onclick = byId('edit').onclick = () => showBuilder(true);
byId('play').onclick = () => showBuilder(false);
picker.onchange = () => {
  selected = +picker.value;
  refresh();
};
preview.onclick = event => {
  const x = (event.offsetX * 600 / preview.clientWidth - 10) / scale;
  const index = layout(course).findIndex(roof => x >= roof.left && x <= roof.right);
  if (index >= 0) {
    selected = index;
    refresh();
  }
};
sliders.forEach((slider,i) => {
  slider.oninput = () => {
    if (i === 3) course.assist = +slider.value;
    else course.roofs[selected][i] = +slider.value;
    saveCourse();
  };
});
byId('add').onclick = () => {
  selected = course.roofs.length;
  course.roofs.push([180,0,40]);
  saveCourse();
};
byId('remove').onclick = () => {
  course.roofs.splice(selected,1);
  course.roofs[0][2] = 0;
  selected = Math.min(selected,course.roofs.length-1);
  saveCourse();
};
byId('reset').onclick = () => {
  course = structuredClone(starter);
  selected = 0;
  saveCourse();
};
restartGame(course);
