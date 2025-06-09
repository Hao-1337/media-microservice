export default async function bundleHandler(file: string, userId: string) {
    console.log(file, userId);

    return Promise.resolve({ sus: 0 });
}
