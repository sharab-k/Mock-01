import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import ClassResultDownload from '../ClassResultDownload'

afterEach(() => { cleanup(); vi.unstubAllGlobals() })

const choose = (date: string, subject: string) => {
  fireEvent.change(screen.getByLabelText('Date'), { target: { value: date } })
  fireEvent.change(screen.getByLabelText('Subject'), { target: { value: subject } })
}
const button = () => screen.getByRole('button', { name: /download excel/i }) as HTMLButtonElement
const view = () => render(<ClassResultDownload grade="11" section="A" subjects={['Urdu', 'Physics']} marks={[{ subject: 'Biology' }]} />)

describe('Download result: date, then subject', () => {
  it('needs both, and offers the grade\'s subjects plus those that have marks', () => {
    view()
    expect(button().disabled).toBe(true)
    expect(Array.from((screen.getByLabelText('Subject') as HTMLSelectElement).options).map((o) => o.value)).toEqual(['', 'Biology', 'Physics', 'Urdu'])
    choose('2026-09-11', 'Urdu')
    expect(button().disabled).toBe(false)
  })

  it('an exam that was never added opens a pop-up and downloads nothing', async () => {
    const fetchMock = vi.fn().mockResolvedValue(Response.json({ error: 'No Urdu exam was ever added for Grade 11-A on 2026-09-12.' }, { status: 404 }))
    const createUrl = vi.fn()
    vi.stubGlobal('fetch', fetchMock)
    vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: createUrl, revokeObjectURL: vi.fn() }))
    view()
    choose('2026-09-12', 'Urdu')
    fireEvent.click(button())
    const popup = await screen.findByRole('alertdialog')
    expect(popup.textContent).toContain('This exam was not enrolled')
    expect(popup.textContent).toContain('2026-09-12')
    expect(createUrl).not.toHaveBeenCalled()
    expect(fetchMock.mock.calls[0][0]).toBe('/api/marks/export?grade=11&section=A&subject=Urdu&date=2026-09-12')
    fireEvent.click(screen.getByRole('button', { name: 'OK' }))
    expect(screen.queryByRole('alertdialog')).toBeNull()
  })

  it('an exam that exists is saved as a file, with no pop-up', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('xlsx', { headers: { 'content-disposition': 'attachment; filename="result-11-A-Urdu.xlsx"' } })))
    const createUrl = vi.fn(() => 'blob:x')
    vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: createUrl, revokeObjectURL: vi.fn() }))
    const clicked: string[] = []
    const spy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) { clicked.push(this.download) })
    view()
    choose('2026-09-11', 'Urdu')
    fireEvent.click(button())
    await waitFor(() => expect(clicked).toEqual(['result-11-A-Urdu.xlsx']))
    expect(screen.queryByRole('alertdialog')).toBeNull()
    spy.mockRestore()
  })
})
