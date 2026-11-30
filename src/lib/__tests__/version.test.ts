
describe('the move to our own signing key (30 Nov)', () => {
  const { updateKind } = require('../version');
  it('tells test-key installs to reinstall once the download uses our key', () => {
    expect(updateKind({ build: 200, key: 'own' }, 100, false)).toBe('reinstall');
  });
  it('a plain update everywhere else', () => {
    expect(updateKind({ build: 200, key: 'own' }, 100, true)).toBe('update');
    expect(updateKind({ build: 200, key: 'test' }, 100, false)).toBe('update');
    expect(updateKind({ build: 200 }, 100, false)).toBe('update'); // version.json before the key field
  });
  it('nothing when there is nothing newer', () => {
    expect(updateKind({ build: 100, key: 'own' }, 100, false)).toBe('none');
    expect(updateKind(null, 100, false)).toBe('none');
    expect(updateKind({ build: 200, key: 'own' }, 0, false)).toBe('none'); // dev builds
  });
});
