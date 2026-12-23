import Image from 'next/image';

/** Logo and name, the same on every header. */
export default function BrandMark() {
  return (
    <span className="kmc-brand">
      <Image src="/logo2nd.png" alt="" width={36} height={36} priority className="size-9 object-contain" />
      Keep Me Coding
    </span>
  );
}
