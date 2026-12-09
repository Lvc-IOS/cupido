export async function takeSharedChat(): Promise<{ text: string; fileName: string } | null> {
  try {
    const cache = await caches.open('cupido-share')
    const cached = await cache.match('/shared-chat')
    if (!cached) return null

    const nameHeader = cached.headers.get('X-File-Name')
    const fileName = nameHeader ? decodeURIComponent(nameHeader) : 'shared-chat.txt'
    const blob = await cached.blob()

    await cache.delete('/shared-chat')

    if (fileName.toLowerCase().endsWith('.zip')) {
      throw new Error('Esporta senza media: il file è un archivio')
    }

    const text = await blob.text()
    return { text, fileName }
  } catch (error) {
    // Ensure the temporary file never survives an error.
    try {
      const cache = await caches.open('cupido-share')
      await cache.delete('/shared-chat')
    } catch {
      // Ignore cache cleanup failures.
    }

    if (error instanceof Error && error.message.includes('archivio')) {
      throw error
    }

    return null
  }
}
