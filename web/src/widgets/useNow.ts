import { useEffect, useState } from "preact/hooks";

export function useNow(fast: boolean) {
	const [now, setNow] = useState(new Date());
	useEffect(() => {
		// Seconds change on the second, not somewhere between two of them.
		let id = 0;
		const arm = () => {
			id = window.setTimeout(() => (setNow(new Date()), arm()), fast ? 1005 - (Date.now() % 1000) : 5000);
		};
		arm();
		return () => clearTimeout(id);
	}, [fast]);
	return now;
}
