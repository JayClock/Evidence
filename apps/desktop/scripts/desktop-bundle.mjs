/** Inspect rendered modules, including lazy chunks. A tree-shaken type import carries no write capability. */
export function checkDesktopBundle(bundle, target = 'renderer') {
  const writers = [];
  const acceptanceTools = [];
  for (const chunk of Object.values(bundle)) {
    if (chunk.type !== 'chunk') continue;
    for (const [id, info] of Object.entries(chunk.modules)) {
      if (info.renderedLength === 0) continue;
      const file = id.split(String.fromCharCode(92)).join('/');
      if (
        /[/](?:evidence-acceptance|@evidence[/]acceptance)[/](?:src|dist)[/]/.test(
          file,
        ) ||
        /[/]node_modules[/](?:@stoplight[/]prism-(?:core|http)|@usebruno[/]lang|@playwright[/]test|@oasdiff[/]oasdiff(?:-[^/]+)?|ketting|openapi-backend)[/]/.test(
          file,
        )
      )
        acceptanceTools.push(file);
      if (
        (target === 'main'
          ? /[/]evidence-model-session[/](?:src|dist)[/](?:operators[/](?:registry|execute)[.]|session[/]createModelSession)/.test(
              file,
            )
          : /[/]evidence-model-session[/](?:src|dist)[/](?:mutations[/](?!errors[.])|operators|session[/]createModelSession)/.test(
              file,
            )) ||
        /[/]evidence-delivery-pipeline[/](?:src|dist)[/]/.test(file) ||
        (target !== 'main' &&
          /[/](?:desktop[/]native|@evidence[/]desktop-native)[/](?:src|dist)[/]/.test(
            file,
          )) ||
        (/[/](?:evidence-runtime|@evidence[/]runtime)[/](?:src|dist)[/]/.test(
          file,
        ) &&
          !(
            target === 'main' &&
            /[/](?:evidence-runtime|@evidence[/]runtime)[/](?:src|dist)[/](?:native|localConfig|starterModels|rpc|rpcTransport)[.](?:ts|js)(?:[?].*)?$/.test(
              file,
            )
          ))
      )
        writers.push(file);
    }
  }
  if (writers.length) console.error(writers);
  if (writers.length)
    throw Error('Desktop bundled a workspace writer: ' + writers.join(', '));
  if (acceptanceTools.length)
    throw Error(
      'Desktop bundled CLI acceptance tools: ' + acceptanceTools.join(', '),
    );
}
export function desktopBoundary(target = 'renderer') {
  return {
    name: 'evidence-desktop-boundary',
    generateBundle(_options, bundle) {
      checkDesktopBundle(bundle, target);
    },
  };
}
