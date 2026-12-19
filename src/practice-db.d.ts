declare module 'virtual:practice-db' {
  export const source: string | null
  export const supplied: Record<string, readonly [n: number, m: number | null]>
  const rows: Record<
    string,
    readonly [
      id: number,
      category: string,
      methods: string,
      time: string,
      space: string,
      n: number | null,
      m: number | null,
    ]
  >
  export default rows
}
