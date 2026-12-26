import { join, parse, sep } from 'node:path'
import { expect, test } from 'vitest'
import { recentList } from '../src/main/recent'

const root = parse(process.cwd()).root
const names = (list: ReturnType<typeof recentList>) => list.list().map((entry) => entry.name)

test('lists names only, newest first, and finds the path by id', () => {
  const list = recentList()
  list.add(join(root, 'a', 'alpha'), 'folder')
  list.add(join(root, 'b', 'CD1', 'DICOMDIR'), 'disc')
  expect(list.list()).toEqual([
    { id: expect.any(String), name: 'CD1', kind: 'disc' },
    { id: expect.any(String), name: 'alpha', kind: 'folder' },
  ])
  const [disc, folder] = list.list()
  expect(list.get(disc!.id)?.path).toBe(join(root, 'b', 'CD1', 'DICOMDIR'))
  expect(list.get(folder!.id)?.path).toBe(join(root, 'a', 'alpha'))
  expect(list.get('other')).toBeUndefined()
  list.clear()
  expect(list.list()).toEqual([])
  expect(list.get(disc!.id)).toBeUndefined()
})

test('moves the same path to the top, and keeps two folders of one name', () => {
  const list = recentList()
  list.add(join(root, 'a', 'study'), 'folder')
  list.add(join(root, 'b', 'study'), 'folder')
  list.add(join(root, 'c'), 'folder')
  list.add(join(root, 'a', 'study') + sep, 'folder')
  expect(names(list)).toEqual(['study', 'c', 'study'])
})

test.runIf(process.platform === 'win32')('takes another case for the same path', () => {
  const list = recentList()
  list.add('C:\\Scans', 'folder')
  list.add('c:\\scans', 'folder')
  expect(names(list)).toEqual(['scans'])
})

test('keeps the last 8', () => {
  const list = recentList()
  for (let at = 1; at <= 10; at++) list.add(join(root, `f${at}`), 'folder')
  expect(names(list)).toEqual(['f10', 'f9', 'f8', 'f7', 'f6', 'f5', 'f4', 'f3'])
})

test('names a root of a drive, and shows a name as plain text', () => {
  const list = recentList()
  list.add(root, 'folder')
  list.add(join(root, 'DICOMDIR'), 'disc')
  list.add(join(root, 'a\u202eb'), 'folder')
  expect(names(list)).toEqual(['a b', 'Disc', 'Drive'])
})
