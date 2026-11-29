// Masks timing fields so a real capture and a simulator run compare equal (labs.md fidelity rule).
// Masked: RTT values, the rtt summary line, elapsed time in ping statistics, route uptimes in `show ip route`.
export function maskTiming(text: string): string {
  return text
    .replace(/time=[\d.]+ ?ms/g, 'time=<T> ms')
    .replace(/, time \d+ms/g, ', time <T>')
    .replace(/^rtt min\/avg\/max\/mdev = .*$/gm, 'rtt <masked>')
    .replace(/, \d{2}:\d{2}:\d{2}$/gm, ', <uptime>')
    .replace(/^\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}:\d{2}\S*/gm, '<timestamp>');
}
